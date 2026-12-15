// partners.js — форма партнёрства
import { Api } from './api.js';

const form = document.getElementById('partner-form');
const errEl = document.getElementById('p-error');
const okEl = document.getElementById('p-success');

// предвыбор направления из ?direction=
const dir = new URLSearchParams(location.search).get('direction');
if (dir && form) {
  const sel = form.querySelector('[name="direction"]');
  if (sel) sel.value = dir;
}

form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (errEl) errEl.textContent = '';
  if (okEl) okEl.textContent = '';
  const fd = new FormData(form);
  try {
    await Api.partners({
      org: fd.get('org'),
      contact: fd.get('contact'),
      email: fd.get('email'),
      direction: fd.get('direction'),
      about: fd.get('about')
    });
    if (okEl) okEl.textContent = 'Запрос отправлен. Мы свяжемся с вами.';
    form.reset();
  } catch (err) {
    if (errEl) errEl.textContent = err.message || 'Не удалось отправить запрос';
  }
});