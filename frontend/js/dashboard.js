// dashboard.js — личный кабинет: роли, заявки, ачивки, рейтинг
import {
  Api, getUser, escapeHtml, formatDateLong, STATUS_LABELS
} from './api.js';
import { requestCard, bindCards } from './requests.js';

const LEVELS = [
  { name: 'Новичок', xp: 0 },
  { name: 'Активный', xp: 100 },
  { name: 'Опытный', xp: 300 },
  { name: 'Эксперт', xp: 600 },
  { name: 'Легенда', xp: 1000 },
];

const ACH_ICONS = {
  first_step: '😉', helper_5: '🤝', helper_10: '⭐', master: '🏆',
  legend: '👑', five_star: '🌟', loved: '💗', diverse: '🎯', mentor: '🤓',
};

let currentUser = null;
let allAvailable = [];
let allMine = [];

document.addEventListener('DOMContentLoaded', async () => {
  let user = getUser();
  if (!user) {
    try { user = await Api.me(); localStorage.setItem('ryadom_user', JSON.stringify(user)); }
    catch { location.href = '/auth'; return; }
  }
  currentUser = user;

  renderHead();
  renderRating();
  bindFilters();
  bindNewRequestBtn();
  await Promise.all([loadAvailable(), loadMine(), loadAchievements()]);
});

document.addEventListener('requests:reload', () => {
  loadAvailable(); loadMine(); refreshMe();
});

function refreshMe() {
  Api.me().then((u) => {
    currentUser = u;
    localStorage.setItem('ryadom_user', JSON.stringify(u));
    renderRating();
  }).catch(() => {});
}

function renderHead() {
  const h1 = document.getElementById('welcome-msg');
  const sub = document.getElementById('welcome-sub');
  const newBtn = document.getElementById('btn-new-request');
  if (h1) h1.textContent = `Здравствуйте, ${currentUser.name}`;
  if (currentUser.role === 'volunteer') {
    if (sub) sub.textContent = 'Выберите заявку, которой можете помочь.';
    if (newBtn) newBtn.style.display = 'none';
  } else {
    if (sub) sub.textContent = 'Расскажите, какая помощь вам сейчас нужна.';
    if (newBtn) newBtn.style.display = '';
  }
}

function renderRating() {
  const xp = currentUser.xp || 0;
  const current = [...LEVELS].reverse().find((l) => xp >= l.xp) || LEVELS[0];
  const next = LEVELS.find((l) => l.xp > xp);
  const label = document.getElementById('level-label');
  const fill = document.getElementById('level-fill');
  const nextEl = document.getElementById('level-next');
  if (label) label.textContent = `${current.name} · ${xp} XP`;
  if (nextEl) nextEl.textContent = next
    ? `До «${next.name}»: ${next.xp - xp} XP`
    : 'Максимальный уровень достигнут';
  if (fill) {
    const span = next ? (next.xp - current.xp) : 1;
    const passed = xp - current.xp;
    fill.style.width = `${next ? Math.min(100, Math.round((passed / span) * 100)) : 100}%`;
  }
}

function bindFilters() {
  const fc = document.getElementById('f-category');
  const fd = document.getElementById('f-date');
  const fs = document.getElementById('f-my-status');
  [fc, fd].forEach((el) => el?.addEventListener('change', renderAvailable));
  fs?.addEventListener('change', renderMine);
}

/* ---------- Кнопка создания заявки ---------- */
function bindNewRequestBtn() {
  const btn = document.getElementById('btn-new-request');
  if (!btn) return;
  btn.addEventListener('click', openNewRequestModal);
}

function openNewRequestModal() {
  let modal = document.getElementById('new-request-modal');
  if (modal) {
    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    return;
  }
  modal = document.createElement('div');
  modal.id = 'new-request-modal';
  modal.className = 'dash-modal';
  modal.innerHTML = `
    <div class="dash-modal__card">
      <button type="button" class="dash-modal__close" aria-label="Закрыть">✕</button>
      <p class="dash-modal__eyebrow">Новая заявка</p>
      <h2 class="dash-modal__title">Опишите, чем нужна помощь</h2>
      <p class="dash-modal__sub">Чем понятнее просьба, тем проще волонтёру откликнуться.</p>
      <div class="notice">Пожалуйста, не добавляйте медицинские документы, диагнозы и другие чувствительные сведения.</div>
      <form class="dash-modal__form" id="new-request-form">
        <div>
          <label class="dash-modal__label" for="nr-title">Коротко о просьбе *</label>
          <input class="dash-modal__input" id="nr-title" name="title" required maxlength="200" placeholder="Например, передать вещи из пункта выдачи">
        </div>
        <div class="dash-modal__row">
          <div>
            <label class="dash-modal__label" for="nr-category">Категория *</label>
            <select class="dash-modal__input" id="nr-category" name="category" required>
              <option value="">Выберите категорию</option>
              <option value="delivery">Передача вещей</option>
              <option value="parcel">Доставка посылки</option>
              <option value="walk">Прогулка</option>
              <option value="talk">Общение и поддержка</option>
              <option value="other">Другое</option>
            </select>
          </div>
          <div>
            <label class="dash-modal__label" for="nr-date">Желаемая дата</label>
            <input class="dash-modal__input" id="nr-date" type="date" name="desired_date">
          </div>
        </div>
        <div>
          <label class="dash-modal__label" for="nr-desc">Что нужно сделать? *</label>
          <textarea class="dash-modal__input" id="nr-desc" name="description" required placeholder="Опишите, какая помощь нужна. Не указывайте диагнозы и подробности лечения."></textarea>
        </div>
        <div>
          <label class="dash-modal__label" for="nr-coord">Как согласовать передачу?</label>
          <textarea class="dash-modal__input" id="nr-coord" name="coordination" placeholder="Укажите только необходимую информацию. Не публикуйте номер палаты или другие личные данные." style="min-height:80px"></textarea>
        </div>
        <div>
          <label class="dash-modal__label" for="nr-wishes">Дополнительные пожелания</label>
          <textarea class="dash-modal__input" id="nr-wishes" name="wishes" placeholder="Необязательное поле: удобное время, формат общения и другие детали." style="min-height:96px"></textarea>
        </div>
        <button type="submit" class="dash-modal__submit">Опубликовать заявку</button>
        <div class="dash-modal__error" id="nr-error"></div>
      </form>
    </div>`;
  document.body.appendChild(modal);

  const close = () => { modal.classList.remove('is-open'); document.body.style.overflow = ''; };
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  modal.querySelector('.dash-modal__close').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('is-open')) close(); });

  modal.querySelector('#new-request-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = modal.querySelector('#nr-error');
    err.textContent = '';
    const fd = new FormData(e.target);
    try {
      await Api.createRequest({
        title: fd.get('title'),
        category: fd.get('category'),
        desired_date: fd.get('desired_date') || null,
        description: fd.get('description'),
        coordination: fd.get('coordination') || '',
        wishes: fd.get('wishes') || '',
      });
      close();
      await loadMine();
      refreshMe();
    } catch (ex) {
      const violations = ex.data?.violations ? ` (${ex.data.violations.join(', ')})` : '';
      err.textContent = (ex.message || 'Не удалось создать заявку') + violations;
    }
  });

  modal.classList.add('is-open');
  document.body.style.overflow = 'hidden';
  setTimeout(() => modal.querySelector('#nr-title')?.focus(), 40);
}

/* ---------- Доступные заявки ---------- */
async function loadAvailable() {
  const section = document.getElementById('section-available');
  if (currentUser.role !== 'volunteer') {
    if (section) section.style.display = 'none';
    return;
  }
  if (section) section.style.display = '';
  const el = document.getElementById('available-list');
  try {
    const items = await Api.listRequests();
    allAvailable = items.filter((r) => r.status === 'new');
    renderAvailable();
  } catch {
    if (el) el.innerHTML = '<p class="empty">Не удалось загрузить заявки</p>';
  }
}

function renderAvailable() {
  const el = document.getElementById('available-list');
  const countEl = document.getElementById('available-count');
  if (!el) return;
  const cat = document.getElementById('f-category')?.value || '';
  const dateFrom = document.getElementById('f-date')?.value || '';
  let items = [...allAvailable];
  if (cat) items = items.filter((r) => r.category === cat);
  if (dateFrom) items = items.filter((r) => !r.desired_date || r.desired_date >= dateFrom);
  if (countEl) countEl.textContent = `Найдено: ${items.length}`;
  if (!items.length) { el.innerHTML = '<p class="empty">Нет доступных заявок по выбранным фильтрам</p>'; return; }
  el.innerHTML = items.map(requestCard).join('');
  bindCards(el);
}

/* ---------- Мои заявки ---------- */
async function loadMine() {
  try {
    const items = await Api.listRequests();
    allMine = currentUser.role === 'volunteer'
      ? items.filter((r) => r.volunteer && r.volunteer.id === currentUser.id)
      : items.filter((r) => r.author && r.author.id === currentUser.id);
    renderMine();
  } catch {
    const el = document.getElementById('my-list');
    if (el) el.innerHTML = '<p class="empty">Не удалось загрузить заявки</p>';
  }
}

function renderMine() {
  const el = document.getElementById('my-list');
  const countEl = document.getElementById('my-count');
  const titleEl = document.getElementById('my-title');
  if (!el) return;
  const st = document.getElementById('f-my-status')?.value || '';
  let items = [...allMine];
  if (st) items = items.filter((r) => r.status === st);
  else items = items.filter((r) => !['done', 'cancelled'].includes(r.status));
  if (countEl) countEl.textContent = `${items.length} из ${allMine.length}`;
  if (titleEl) titleEl.textContent = st ? (STATUS_LABELS[st] || st) : 'Активные заявки';
  if (!items.length) { el.innerHTML = '<p class="empty">У вас пока нет заявок</p>'; return; }
  el.innerHTML = items.map(requestCard).join('');
  bindCards(el);
}

/* ---------- Ачивки ---------- */
async function loadAchievements() {
  const el = document.getElementById('achievements-list');
  const countEl = document.getElementById('ach-count');
  if (!el) return;
  try {
    const items = await Api.achievements();
    const earned = items.filter((a) => a.earned).length;
    if (countEl) countEl.textContent = `(${earned}/${items.length})`;
    el.innerHTML = items.map((a) => `
      <div class="dash-ach ${a.earned ? '' : 'locked'}">
        <div class="dash-ach__icon">${ACH_ICONS[a.code] || '🏅'}</div>
        <div class="dash-ach__name">${escapeHtml(a.title)}</div>
      </div>`).join('');
  } catch {
    el.innerHTML = '<p class="empty">Не удалось загрузить ачивки</p>';
  }
}