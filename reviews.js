export const safe = value => String(value ?? '').replace(/[&<>"']/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
export const reviewScore = () => 0;

export function ratingMarkup(id, fallback = 'Пока без отзывов') {
  return `<span>${safe(fallback)}</span>`;
}

export function refreshReviewSummaries() {}

export function loadReviewBoard(root, id) {
  const panel = root.querySelector('[data-review-board]');
  if (panel?.dataset.reviewBoard === id) {
    panel.innerHTML = '<p class="dim">Отзывы доступны в серверной версии AKKONY.</p>';
  }
}

export function attachReviewActions() {}
