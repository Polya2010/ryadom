// notifications.js — блок уведомлений в сайдбаре
import { Api, escapeHtml, formatDate } from './api.js';

document.addEventListener('DOMContentLoaded', async () => {
  const listEl = document.getElementById('notifications-list');
  const countEl = document.getElementById('notif-count');
  const markRead = document.getElementById('mark-read');
  if (!listEl) return;

  async function load() {
    try {
      const items = await Api.notifications();
      render(items);
    } catch {
      listEl.innerHTML = '<p class="empty">Не удалось загрузить уведомления</p>';
    }
  }

  function render(items) {
    const unread = items.filter((n) => !n.is_read).length;
    if (countEl) countEl.textContent = String(unread);
    if (!items.length) {
      listEl.innerHTML = '<p class="empty">Пока нет уведомлений</p>';
      return;
    }
    listEl.innerHTML = items.map((n) => `
      <div class="dash-notif ${n.is_read ? '' : 'is-unread'}">
        <p class="dash-notif__title">${escapeHtml(n.title || '')}</p>
        <p class="dash-notif__text">${escapeHtml(n.text || '')}</p>
        <p class="dash-notif__date">${formatDate(n.created_at)}</p>
      </div>`).join('');
  }

  if (markRead) markRead.addEventListener('click', async () => {
    try { await Api.readAllNotifications(); await load(); } catch {}
  });
  await load();
});