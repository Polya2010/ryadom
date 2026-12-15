// api.js — обёртка над fetch + JWT + общие утилиты
const TOKEN_KEY = 'ryadom_access';
const REFRESH_KEY = 'ryadom_refresh';
const USER_KEY = 'ryadom_user';

export function getToken() { return localStorage.getItem(TOKEN_KEY); }
export function getRefresh() { return localStorage.getItem(REFRESH_KEY); }
export function getUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); }
  catch { return null; }
}
export function setAuth({ access, refresh, user }) {
  if (access) localStorage.setItem(TOKEN_KEY, access);
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}
export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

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

export function formatDateLong(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) + ' г.';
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

async function tryRefresh() {
  const r = getRefresh();
  if (!r) return false;
  try {
    const res = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: { Authorization: `Bearer ${r}` }
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (data.access) { localStorage.setItem(TOKEN_KEY, data.access); return true; }
    return false;
  } catch { return false; }
}

export async function api(path, options = {}, retry = true) {
  const headers = Object.assign({}, options.headers || {});
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
    if (typeof options.body !== 'string') options.body = JSON.stringify(options.body);
  }
  const res = await fetch(path, { ...options, headers });
  if (res.status === 401 && retry) {
    const ok = await tryRefresh();
    if (ok) return api(path, options, false);
    clearAuth();
  }
  let data = null;
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    try { data = await res.json(); } catch { data = null; }
  }
  if (!res.ok) {
    const err = new Error((data && (data.error || data.message)) || `Ошибка ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const Api = {
  register: (payload) => api('/api/auth/register', { method: 'POST', body: payload }),
  login: (payload) => api('/api/auth/login', { method: 'POST', body: payload }),
  me: () => api('/api/auth/me'),

  listRequests: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v) qs.set(k, v); });
    return api('/api/requests' + (qs.toString() ? '?' + qs : ''));
  },
  getRequest: (id) => api(`/api/requests/${id}`),
  createRequest: (payload) => api('/api/requests', { method: 'POST', body: payload }),
  takeRequest: (id) => api(`/api/requests/${id}/take`, { method: 'POST' }),
  completeRequest: (id) => api(`/api/requests/${id}/complete`, { method: 'POST' }),
  cancelRequest: (id) => api(`/api/requests/${id}/cancel`, { method: 'POST' }),

  getChat: (rid) => api(`/api/chat/request/${rid}`),
  sendChat: (rid, text) => api(`/api/chat/request/${rid}`, { method: 'POST', body: { text } }),

  notifications: () => api('/api/notifications'),
  readAllNotifications: () => api('/api/notifications/read-all', { method: 'POST' }),

  leaderboard: () => api('/api/leaderboard'),
  achievements: () => api('/api/leaderboard/achievements'),

  rate: (payload) => api('/api/ratings', { method: 'POST', body: payload }),

  partners: (payload) => api('/api/partners', { method: 'POST', body: payload }),
  faqQuestion: (payload) => api('/api/faq', { method: 'POST', body: payload }),

  support: (payload) => api('/api/support', { method: 'POST', body: payload }),
  mySupport: () => api('/api/support/my'),
};