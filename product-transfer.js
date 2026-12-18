import { categories } from './catalog.js';
import { readGallery } from './media.js?v=transfer-1';

const format = 'akkony-seller-products';
const imageTypes = /^image\/(?:jpeg|png|webp|gif|avif)$/;
const photoSize = 12_000_000;
const backupSize = 128_000_000;

function encodePhoto(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Не удалось прочитать фотографию.'));
    reader.readAsDataURL(blob);
  });
}

async function exportPhotos(product) {
  if (product.photoGroup) {
    const blobs = await readGallery(product.photoGroup);
    if (!Array.isArray(blobs)) throw new Error('В этом браузере отсутствуют фото товара «' + product.name + '».');
    return Promise.all(blobs.map(encodePhoto));
  }
  return Promise.all([product.image, ...(product.photos ?? [])].filter(Boolean).map(async url => {
    if (url.startsWith('data:image/')) return url;
    const source = new URL(url, location.href);
    if (source.origin !== location.origin) throw new Error('Фото товара «' + product.name + '» хранится по внешней ссылке.');
    const response = await fetch(source.href);
    if (!response.ok) throw new Error('Не удалось загрузить фото товара «' + product.name + '».');
    return encodePhoto(await response.blob());
  }));
}

export async function downloadProductBackup({ products, store }) {
  const items = [];
  for (const product of products) {
    const { photoGroup, image, photos, ...fields } = product;
    items.push({ ...fields, photos:await exportPhotos(product) });
  }
  const file = new Blob([JSON.stringify({ format, version:1, store, items })], {type:'application/json'});
  if (file.size > backupSize) throw new Error('Файл с товарами превышает 128 МБ.');
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'AKKONY-Мои-товары.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const string = (value, max) => typeof value === 'string' && value.length <= max;

function decodePhoto(value) {
  if (!string(value, Math.ceil(photoSize / 3) * 4 + 40)) throw new Error('Фото слишком большое.');
  const delimiter = value.indexOf(',');
  const meta = /^data:(image\/[a-z]+);base64$/.exec(value.slice(0, delimiter));
  if (!meta || !imageTypes.test(meta[1])) throw new Error('Не удалось прочитать формат фото.');
  const bytes = Uint8Array.from(atob(value.slice(delimiter + 1)), char => char.charCodeAt(0));
  if (!bytes.length || bytes.length > photoSize) throw new Error('Недопустимый размер фото.');
  return new Blob([bytes], {type:meta[1]});
}

export async function readProductBackup(file) {
  if (file.size > backupSize) throw new Error('Файл с товарами превышает 128 МБ.');
  let backup;
  try { backup = JSON.parse(await file.text()); }
  catch { throw new Error('Выберите файл товаров, выгруженный из AKKONY.'); }
  if (backup?.format !== format || backup.version !== 1 || !Array.isArray(backup.items)) {
    throw new Error('Выберите файл товаров, выгруженный из AKKONY.');
  }
  const store = backup.store;
  if (!string(store?.name,60) || !integer(store.markup,0,500) || ![1,10,100].includes(store.rounding)) {
    throw new Error('Файл содержит неверные настройки магазина.');
  }

  const ids = new Set();
  const items = backup.items.map(item => {
    if (!item || typeof item.id !== 'string' || !/^[\da-z-]{1,80}$/i.test(item.id) || /^\d+$/.test(item.id) ||
        ids.has(item.id) || !string(item.name,80) || !item.name.trim() ||
        !categories.some(category => category.id === item.category) ||
        !integer(item.cost,1,10000000) || !integer(item.qty,0,1000000) ||
        (item.retail != null && !integer(item.retail,1,60000000)) ||
        (item.markup != null && !integer(item.markup,0,500)) ||
        !string(item.description,1600) || typeof item.published !== 'boolean' ||
        !Array.isArray(item.sizes) || !item.sizes.every(size => string(size,160)) ||
        !Array.isArray(item.photos) || item.photos.length > 10) {
      throw new Error('В файле есть повреждённая карточка товара.');
    }
    ids.add(item.id);
    const { id, name, category, cost, retail, markup, qty, sizes, description, published } = item;
    return {
      product:{id, name, category, cost, retail, markup, qty, sizes, description, published},
      photos:item.photos.map(decodePhoto)
    };
  });

  return { store:{name:store.name, markup:store.markup, rounding:store.rounding}, items };
}
