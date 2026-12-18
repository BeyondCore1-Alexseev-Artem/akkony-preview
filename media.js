const galleryUrls = new Map();
let database;
function openGalleryDatabase() {
  if (!database) {
    database = new Promise((resolve,reject) => {
      const request = indexedDB.open('akkony-product-galleries',1);
      request.onupgradeneeded = () => request.result.createObjectStore('galleries');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Не удалось открыть хранилище фотографий.'));
    }).catch(error => { database = null; throw error; });
  }
  return database;
}
async function galleryOperation(mode, operation) {
  const db = await openGalleryDatabase();
  return new Promise((resolve,reject) => {
    const transaction = db.transaction('galleries',mode);
    const request = operation(transaction.objectStore('galleries'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(new Error('Не удалось сохранить фотографии в браузере.'));
  });
}
function keepURLs(group, photos) {
  releaseGallery(group);
  galleryUrls.set(group, photos.map(blob => URL.createObjectURL(blob)));
}
function releaseGallery(group) {
  for (const url of galleryUrls.get(group) ?? []) URL.revokeObjectURL(url);
  galleryUrls.delete(group);
}
export function localPhotos(product) {
  return product.photoGroup ? galleryUrls.get(product.photoGroup) ?? [] : [product.image,...(product.photos ?? [])].filter(Boolean);
}
export async function restoreGalleries(products) {
  const groups = new Set(products.map(product => product.photoGroup).filter(Boolean));
  for (const group of galleryUrls.keys()) if (!groups.has(group)) releaseGallery(group);
  const missing = [...groups].filter(group => !galleryUrls.has(group));
  await Promise.all(missing.map(async group => {
    const photos = await galleryOperation('readonly', store => store.get(group));
    if (photos) keepURLs(group, photos);
  }));
  return missing.length > 0;
}
export function readGallery(group) {
  return galleryOperation('readonly', store => store.get(group));
}
export async function saveGallery(group, photos) {
  await galleryOperation('readwrite', store => store.put(photos,group));
  keepURLs(group, photos);
}
export async function deleteGallery(group) {
  if (!group) return;
  await galleryOperation('readwrite', store => store.delete(group));
  releaseGallery(group);
}
export async function compressPhoto(file, maxEdge = 1100, quality = .82) {
  if (file.size > 12_000_000) throw new Error('Выберите фото размером до 12 МБ.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1,maxEdge / Math.max(img.width,img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(img.width * scale));
    canvas.height = Math.max(1,Math.round(img.height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#1a1b32';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(img,0,0,canvas.width,canvas.height);
    return await new Promise((resolve,reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Не удалось сжать фото.')), 'image/jpeg',quality);
    });
  } catch {
    throw new Error('Не удалось прочитать фото. Попробуйте PNG, JPEG, WebP или AVIF.');
  } finally { URL.revokeObjectURL(url); }
}
