export function renderSellerVerification(root) {
  const panel = root.querySelector('[data-verification-panel]');
  if (!panel) return;
  panel.innerHTML = '<h2>Проверка продавца</h2><p class="dim">Подача заявки доступна в серверной версии AKKONY.</p>';
}

export function submitSellerVerification() {}
