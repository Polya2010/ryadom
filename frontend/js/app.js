// app.js — шапка, модалка auth, тема, бургер, уведомления
import { Api, getUser, clearAuth, getToken, setAuth } from './api.js';

const ROLE_LABEL = { patient: 'Пациент', volunteer: 'Волонтёр', coordinator: 'Координатор' };

/* ---------- Утилиты ---------- */
export function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
export function formatDate(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}
export const STATUS_LABELS = {
  new: 'Новая', in_progress: 'В работе', awaiting: 'Ожидает подтверждения',
  done: 'Выполнена', cancelled: 'Отменена'
};
export const CATEGORY_LABELS = {
  delivery: 'Передача вещей', parcel: 'Доставка посылки',
  walk: 'Прогулка', talk: 'Общение и поддержка', other: 'Другое'
};

/* ---------- Шапка (только рендер, без навешивания обработчиков) ---------- */
async function renderHeaderNav() {
  const nav = document.getElementById('header-nav');
  const drawerActions = document.getElementById('drawer-actions');
  if (!nav && !drawerActions) return;

  let user = getUser();
  if (getToken() && !user) {
    try { user = await Api.me(); localStorage.setItem('ryadom_user', JSON.stringify(user)); }
    catch { user = null; }
  }

  const html = user
    ? `<span class="user-name" title="${escapeHtml(user.name)}">${escapeHtml(user.name)}</span>
       <a class="ghost-btn" href="/dashboard">Кабинет</a>
       <button type="button" class="ghost-btn" data-logout>Выйти</button>`
    : `<button type="button" class="ghost-btn" data-auth-open="login">Войти</button>
       <button type="button" class="btn btn-sm" data-auth-open="register">Стать участником</button>`;

  if (nav) nav.innerHTML = html;

  if (drawerActions) {
    drawerActions.innerHTML = user
      ? `<a class="btn btn-primary" href="/dashboard">Кабинет</a>
         <button type="button" class="btn btn-ghost" data-logout>Выйти</button>`
      : `<button type="button" class="btn btn-primary" data-auth-open="register">Стать участником</button>
         <button type="button" class="btn btn-ghost" data-auth-open="login">Войти</button>`;
  }
}

/* ---------- ДЕЛЕГИРОВАНИЕ КЛИКОВ ----------
   Один обработчик на document ловит клики по [data-auth-open]
   и [data-logout] в любом месте страницы в любой момент времени. */
document.addEventListener('click', (e) => {
  const logoutBtn = e.target.closest('[data-logout]');
  if (logoutBtn) {
    e.preventDefault();
    clearAuth();
    location.href = '/';
    return;
  }
  const authBtn = e.target.closest('[data-auth-open]');
  if (authBtn) {
    e.preventDefault();
    const view = authBtn.dataset.authOpen || 'register';
    const role = authBtn.dataset.role || null;
    openAuthModal(view, role);
  }
});

/* ---------- Модалка auth ---------- */
function ensureAuthModal() {
  let modal = document.getElementById('auth-modal');
  if (modal) return modal;

  modal = document.createElement('div');
  modal.id = 'auth-modal';
  modal.className = 'auth-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.innerHTML = `
    <div class="auth-modal__card">
      <button type="button" class="auth-modal__close" aria-label="Закрыть">✕</button>

      <p class="auth-modal__eyebrow">Аккаунт участника</p>
      <h2 class="auth-modal__title" id="auth-modal-title">Давайте познакомимся</h2>
      <p class="auth-modal__sub" id="auth-modal-sub">Выберите, как вы хотите участвовать в проекте.</p>

      <div class="auth-modal__tabs" id="auth-modal-tabs" data-active="register">
        <div class="auth-modal__tabs-bg"></div>
        <button type="button" class="auth-modal__tab active" data-view="register">Регистрация</button>
        <button type="button" class="auth-modal__tab" data-view="login">Войти</button>
      </div>

      <form class="auth-modal__form" id="modal-register-form">
        <div>
          <span class="auth-modal__label">Роль на платформе</span>
          <div class="auth-modal__roles">
            <label class="auth-role">
              <input type="radio" name="role" value="patient" checked>
              <span class="auth-role__title">
                <svg class="auth-role__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-6.8-4.2-6.8-9.4A3.9 3.9 0 0 1 12 8.3a3.9 3.9 0 0 1 6.8 2.3C18.8 15.8 12 20 12 20z"></path></svg>
                Мне нужна помощь
              </span>
              <span class="auth-role__desc">Хочу оставить заявку на бытовую помощь или поддержку.</span>
            </label>
            <label class="auth-role">
              <input type="radio" name="role" value="volunteer">
              <span class="auth-role__title">
                <svg class="auth-role__icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8.6" cy="8" r="2.6"></circle><circle cx="16" cy="9.4" r="2.1"></circle><path d="M4.4 19.2c0-2.9 1.9-5 4.2-5s4.2 2.1 4.2 5"></path><path d="M13.6 19.2c0-2.4 1.1-4.1 2.8-4.1 1.5 0 2.6 1.2 2.9 3"></path></svg>
                Хочу помогать
              </span>
              <span class="auth-role__desc">Готов(а) брать заявки и помогать по возможности.</span>
            </label>
          </div>
        </div>

        <div>
          <label class="auth-modal__label" for="m-name">Ваше имя *</label>
          <input class="auth-modal__input" id="m-name" type="text" name="name" required autocomplete="name" placeholder="Например, Анна">
        </div>
        <div>
          <label class="auth-modal__label" for="m-email">Электронная почта *</label>
          <input class="auth-modal__input" id="m-email" type="email" name="email" required autocomplete="email" placeholder="name@example.com">
        </div>
        <div class="auth-modal__row">
          <div>
            <label class="auth-modal__label" for="m-pass">Пароль *</label>
            <input class="auth-modal__input" id="m-pass" type="password" name="password" required minlength="6" autocomplete="new-password" placeholder="Не менее 6 символов">
          </div>
          <div>
            <label class="auth-modal__label" for="m-pass2">Повторите пароль *</label>
            <input class="auth-modal__input" id="m-pass2" type="password" name="password2" required minlength="6" autocomplete="new-password" placeholder="Ещё раз">
          </div>
        </div>

        <label class="auth-modal__agree">
          <input type="checkbox" name="agree" required>
          Я согласен(на) с условиями использования и политикой обработки персональных данных.
        </label>

        <button type="submit" class="auth-modal__submit">Создать аккаунт</button>
        <p class="auth-modal__switch">Уже есть аккаунт? <a href="#" data-view="login">Войти</a></p>
        <div class="auth-modal__error" id="modal-register-error"></div>
      </form>

      <form class="auth-modal__form hidden" id="modal-login-form">
        <div>
          <label class="auth-modal__label" for="l-email">Электронная почта *</label>
          <input class="auth-modal__input" id="l-email" type="email" name="email" required autocomplete="email" placeholder="name@example.com">
        </div>
        <div>
          <label class="auth-modal__label" for="l-pass">Пароль *</label>
          <input class="auth-modal__input" id="l-pass" type="password" name="password" required autocomplete="current-password" placeholder="Ваш пароль">
        </div>
        <button type="submit" class="auth-modal__submit">Войти</button>
        <p class="auth-modal__switch">Нет аккаунта? <a href="#" data-view="register">Зарегистрироваться</a></p>
        <div class="auth-modal__error" id="modal-login-error"></div>
      </form>
    </div>`;
  document.body.appendChild(modal);

  const tabs = modal.querySelector('#auth-modal-tabs');
  const regForm = modal.querySelector('#modal-register-form');
  const loginForm = modal.querySelector('#modal-login-form');
  const title = modal.querySelector('#auth-modal-title');
  const sub = modal.querySelector('#auth-modal-sub');

  function setView(view) {
    tabs.dataset.active = view;
    tabs.querySelectorAll('.auth-modal__tab').forEach((b) =>
      b.classList.toggle('active', b.dataset.view === view));
    regForm.classList.toggle('hidden', view !== 'register');
    loginForm.classList.toggle('hidden', view !== 'login');
    if (view === 'register') {
      title.textContent = 'Давайте познакомимся';
      sub.textContent = 'Выберите, как вы хотите участвовать в проекте.';
    } else {
      title.textContent = 'С возвращением';
      sub.textContent = 'Войдите, чтобы продолжить помощь или получить её.';
    }
  }
  tabs.querySelectorAll('.auth-modal__tab').forEach((btn) =>
    btn.addEventListener('click', () => setView(btn.dataset.view)));
  modal.querySelectorAll('a[data-view]').forEach((a) =>
    a.addEventListener('click', (e) => { e.preventDefault(); setView(a.dataset.view); }));

  modal.querySelector('.auth-modal__close').addEventListener('click', closeAuthModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeAuthModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('is-open')) closeAuthModal();
  });

  regForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = modal.querySelector('#modal-register-error');
    err.textContent = '';
    const fd = new FormData(regForm);
    const password = fd.get('password');
    const password2 = fd.get('password2');
    if (password !== password2) { err.textContent = 'Пароли не совпадают'; return; }
    try {
      const data = await Api.register({
        name: fd.get('name'),
        email: fd.get('email'),
        password,
        role: fd.get('role')
      });
      setAuth(data);
      location.href = '/dashboard';
    } catch (ex) {
      err.textContent = ex.message || 'Не удалось зарегистрироваться';
    }
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = modal.querySelector('#modal-login-error');
    err.textContent = '';
    const fd = new FormData(loginForm);
    try {
      const data = await Api.login({ email: fd.get('email'), password: fd.get('password') });
      setAuth(data);
      location.href = '/dashboard';
    } catch (ex) {
      err.textContent = ex.message || 'Неверный email или пароль';
    }
  });

  return modal;
}

export function openAuthModal(view = 'register', role = null) {
  const modal = ensureAuthModal();
  const tabs = modal.querySelector('#auth-modal-tabs');
  tabs.dataset.active = view;
  tabs.querySelectorAll('.auth-modal__tab').forEach((b) =>
    b.classList.toggle('active', b.dataset.view === view));
  modal.querySelector('#modal-register-form').classList.toggle('hidden', view !== 'register');
  modal.querySelector('#modal-login-form').classList.toggle('hidden', view !== 'login');
  const title = modal.querySelector('#auth-modal-title');
  const sub = modal.querySelector('#auth-modal-sub');
  if (view === 'register') {
    title.textContent = 'Давайте познакомимся';
    sub.textContent = 'Выберите, как вы хотите участвовать в проекте.';
  } else {
    title.textContent = 'С возвращением';
    sub.textContent = 'Войдите, чтобы продолжить помощь или получить её.';
  }
  if (role) {
    const input = modal.querySelector(`input[name="role"][value="${role}"]`);
    if (input) input.checked = true;
  }
  modal.classList.add('is-open');
  document.body.style.overflow = 'hidden';
}
export function closeAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.classList.remove('is-open');
  document.body.style.overflow = '';
}

/* ---------- Бургер и drawer ---------- */
function initBurger() {
  const burger = document.getElementById('burger-btn');
  const drawer = document.getElementById('mobile-drawer');
  if (!burger || !drawer) return;
  const setOpen = (open) => {
    burger.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    drawer.classList.toggle('is-open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
  };
  burger.addEventListener('click', () => setOpen(!drawer.classList.contains('is-open')));
  drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
}

/* ---------- Тема ---------- */
function initTheme() {
  const btn = document.getElementById('theme-btn');
  const apply = (dark) => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  };
  const saved = localStorage.getItem('ryadom_theme');
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  apply(saved === 'dark' || (saved === null && prefersDark));
  if (btn) {
    btn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme !== 'dark';
      localStorage.setItem('ryadom_theme', next ? 'dark' : 'light');
      apply(next);
    });
  }
}

/* ---------- Уведомления ---------- */
async function initNotifications() {
  const bell = document.getElementById('bell-btn');
  const panel = document.getElementById('notif-panel');
  const list = document.getElementById('notif-list');
  const badge = document.getElementById('bell-badge');
  const readAll = document.getElementById('notif-readall');
  if (!bell || !panel) return;

  bell.addEventListener('click', async (e) => {
    e.stopPropagation();
    const open = !panel.classList.contains('is-open');
    panel.classList.toggle('is-open', open);
    bell.setAttribute('aria-expanded', String(open));
    if (open) await loadNotifications();
  });
  document.addEventListener('click', (e) => {
    if (!panel.contains(e.target) && e.target !== bell && !bell.contains(e.target)) {
      panel.classList.remove('is-open');
      bell.setAttribute('aria-expanded', 'false');
    }
  });
  if (readAll) readAll.addEventListener('click', async () => {
    try { await Api.readAllNotifications(); await loadNotifications(); } catch {}
  });

  async function loadNotifications() {
    if (!getToken()) { renderEmpty(); return; }
    try {
      const items = await Api.notifications();
      renderItems(items);
    } catch { renderEmpty(); }
  }
  function renderEmpty() {
    if (list) list.innerHTML = `<li class="notif-empty">Пока нет уведомлений</li>`;
    if (badge) { badge.classList.remove('is-on'); badge.textContent = '0'; }
  }
  function renderItems(items) {
    const unread = items.filter((n) => !n.is_read).length;
    if (badge) {
      badge.textContent = String(unread);
      badge.classList.toggle('is-on', unread > 0);
    }
    if (!list) return;
    if (!items.length) { renderEmpty(); return; }
    list.innerHTML = items.map((n) => `
      <li class="notif-item ${n.is_read ? '' : 'is-unread'}">
        <p class="notif-title">${escapeHtml(n.title || '')}</p>
        <p class="notif-text">${escapeHtml(n.text || '')}</p>
        <p class="notif-date">${formatDate(n.created_at)}</p>
      </li>`).join('');
  }
  if (getToken()) loadNotifications();
}

/* ---------- Ревилы и липкая шапка ---------- */
function initReveal() {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;
  if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('is-in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('is-in'); io.unobserve(entry.target); }
    });
  }, { threshold: 0.12 });
  els.forEach((el) => io.observe(el));
}
function initStickyShadow() {
  const header = document.getElementById('site-header');
  if (!header) return;
  const onScroll = () => header.classList.toggle('is-stuck', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
}

/* ---------- Запуск ---------- */
document.addEventListener('DOMContentLoaded', () => {
  renderHeaderNav();
  initBurger();
  initTheme();
  initNotifications();
  initReveal();
  initStickyShadow();
});