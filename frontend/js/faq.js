// faq.js — форма вопроса
import { Api } from './api.js';

const form = document.getElementById('question-form');
const okEl = document.getElementById('q-success');

form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (okEl) okEl.textContent = '';
  const fd = new FormData(form);
  try {
    await Api.faqQuestion({ question: fd.get('question') });
    if (okEl) okEl.textContent = 'Вопрос отправлен. Спасибо!';
    form.reset();
  } catch (err) {
    if (okEl) okEl.textContent = err.message || 'Не удалось отправить вопрос';
  }
});