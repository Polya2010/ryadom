// rating.js — звёзды и отправка оценки
import { Api } from './api.js';

const starsEl = document.getElementById('stars');
const form = document.getElementById('rating-form');
const errEl = document.getElementById('rating-error');
let score = 0;

const rid = Number(new URLSearchParams(location.search).get('request_id') || 0);

starsEl?.querySelectorAll('.star').forEach((star) => {
  star.addEventListener('click', () => {
    score = Number(star.dataset.value);
    starsEl.querySelectorAll('.star').forEach((s) => {
      s.classList.toggle('is-active', Number(s.dataset.value) <= score);
    });
  });
});

form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (errEl) errEl.textContent = '';
  if (!score) { if (errEl) errEl.textContent = 'Выберите оценку'; return; }
  const fd = new FormData(form);
  try {
    await Api.rate({ request_id: rid, score, comment: fd.get('comment') || '' });
    location.href = '/requests';
  } catch (err) {
    if (errEl) errEl.textContent = err.message || 'Не удалось отправить оценку';
  }
});