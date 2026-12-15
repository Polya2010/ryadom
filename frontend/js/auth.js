// auth.js — слайдер, роль, отправка форм
import { Api, setAuth } from './api.js';

const tabs = document.getElementById('slider-tabs');
const registerForm = document.getElementById('register-form');
const loginForm = document.getElementById('login-form');
const roleExtra = document.getElementById('role-extra');

/* ---------- Переключение вкладок ---------- */
function setView(view) {
  if (!tabs) return;
  tabs.dataset.active = view;
  tabs.querySelectorAll('.slider-tab').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  if (registerForm) registerForm.classList.toggle('hidden', view !== 'register');
  if (loginForm) loginForm.classList.toggle('hidden', view !== 'login');
}
tabs?.querySelectorAll('.slider-tab').forEach((btn) => {
  btn.addEventListener('click', () => setView(btn.dataset.view));
});
document.querySelectorAll('[data-view]').forEach((el) => {
  if (el.tagName === 'A') el.addEventListener('click', (e) => { e.preventDefault(); setView(el.dataset.view); });
});

/* ---------- Предвыбор роли из ?role=... ---------- */
function preselectRole() {
  const role = new URLSearchParams(location.search).get('role');
  if (!role) return;
  const input = document.querySelector(`input[name="role"][value="${role}"]`);
  if (input) { input.checked = true; updateRoleExtra(); }
}
document.querySelectorAll('input[name="role"]').forEach((r) => r.addEventListener('change', updateRoleExtra));

function updateRoleExtra() {
  if (!roleExtra) return;
  const role = document.querySelector('input[name="role"]:checked')?.value;
  if (role === 'patient') {
    roleExtra.innerHTML = `После регистрации вы сможете создать заявку: описать просьбу, выбрать категорию и удобную дату. Не указывайте диагнозы и номер палаты.`;
  } else if (role === 'volunteer') {
    roleExtra.innerHTML = `После регистрации волонтёр проходит проверку и инструктаж. Только после этого открывается доступ к заявкам пациентов.`;
  } else {
    roleExtra.innerHTML = '';
  }
}
preselectRole();
updateRoleExtra();

/* ---------- Регистрация ---------- */
registerForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('register-error');
  if (errEl) errEl.textContent = '';
  const fd = new FormData(registerForm);
  const password = fd.get('password');
  const password2 = fd.get('password2');
  if (password !== password2) {
    if (errEl) errEl.textContent = 'Пароли не совпадают';
    return;
  }
  try {
    const data = await Api.register({
      name: fd.get('name'),
      email: fd.get('email'),
      password,
      role: fd.get('role')
    });
    setAuth(data);
    location.href = '/dashboard';
  } catch (err) {
    if (errEl) errEl.textContent = err.message || 'Не удалось зарегистрироваться';
  }
});

/* ---------- Вход ---------- */
loginForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('login-error');
  if (errEl) errEl.textContent = '';
  const fd = new FormData(loginForm);
  try {
    const data = await Api.login({ email: fd.get('email'), password: fd.get('password') });
    setAuth(data);
    location.href = '/dashboard';
  } catch (err) {
    if (errEl) errEl.textContent = err.message || 'Неверный email или пароль';
  }
});