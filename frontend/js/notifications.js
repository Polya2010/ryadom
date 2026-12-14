import { api } from './api.js';

export function initNotifications() {
    loadNotifications();
    setInterval(loadNotifications, 30000);
}

async function loadNotifications() {
    const res = await api.get('/notifications');
    if (!res.ok) return;
    const list = await res.json();
    const unread = list.filter(n => !n.is_read).length;

    let badge = document.getElementById('notif-badge');
    if (!badge) {
        const header = document.querySelector('.header nav');
        if (!header) return;
        badge = document.createElement('span');
        badge.id = 'notif-badge';
        badge.className = 'notif-badge';
        header.prepend(badge);
        badge.onclick = async () => {
            await api.post('/notifications/read-all');
            loadNotifications();
        };
    }
    badge.textContent = unread || '';
    badge.style.display = unread ? 'inline-block' : 'none';
}