import { api } from './api.js';

export async function renderDashboard(app) {
    const userRes = await api.get('/auth/me');
    if (!userRes.ok) { location.pathname = '/auth'; return; }
    const user = await userRes.json();

    const reqRes = await api.get('/requests');
    const requests = await reqRes.json();

    const notifRes = await api.get('/notifications');
    const notifications = notifRes.ok ? await notifRes.json() : [];

    const myRequests = user.role === 'patient'
        ? requests.filter(r => r.author.id === user.id)
        : requests.filter(r => r.volunteer && r.volunteer.id === user.id);

    const active = myRequests.filter(r => ['new','in_progress','awaiting'].includes(r.status));
    const done = myRequests.filter(r => r.status === 'done').length;

    app.innerHTML = `
        <div class="container">
            <section class="welcome">
                <h1>Здравствуйте, ${escapeHtml(user.name)}</h1>
                <p class="welcome-sub">
                    ${user.role === 'patient'
                        ? 'Расскажите, какая помощь вам сейчас нужна.'
                        : 'Выберите заявку и помогите тому, кто в этом нуждается.'}
                </p>
                <div class="welcome-actions">
                    ${user.role === 'patient'
                        ? '<a href="/new" data-route="/new" class="btn btn-primary">+ Создать заявку</a>'
                        : '<a href="/requests" data-route="/requests" class="btn btn-primary">Доступные заявки</a>'}
                    <a href="/leaderboard" data-route="/leaderboard" class="btn btn-ghost">Мой рейтинг</a>
                </div>
            </section>

            <section class="stats">
                <div class="stat-card">
                    <div class="stat-value">${user.xp}</div>
                    <div class="stat-label">Очки опыта</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${user.level}</div>
                    <div class="stat-label">Уровень</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${active.length}</div>
                    <div class="stat-label">Активных заявок</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${done}</div>
                    <div class="stat-label">Выполнено</div>
                </div>
            </section>

            <section class="dashboard-grid">
                <div class="panel">
                    <div class="panel-header">
                        <h2>Мои заявки</h2>
                        <a href="/requests" data-route="/requests" class="link">Все →</a>
                    </div>
                    ${active.length === 0
                        ? '<p class="empty">Заявок пока нет</p>'
                        : active.slice(0, 5).map(r => `
                            <div class="mini-request">
                                <div class="mini-request-top">
                                    <span class="status status-${r.status}">${statusLabel(r.status)}</span>
                                    <span class="mini-cat">${categoryLabel(r.category)}</span>
                                </div>
                                <div class="mini-request-title">${escapeHtml(r.title)}</div>
                                <a href="/chat/${r.id}" data-route="/chat/${r.id}" class="link">Открыть чат →</a>
                            </div>`).join('')}
                </div>

                <div class="panel">
                    <div class="panel-header">
                        <h2>Уведомления</h2>
                        <button class="link" id="mark-read">Отметить все</button>
                    </div>
                    ${notifications.length === 0
                        ? '<p class="empty">Уведомлений нет</p>'
                        : notifications.slice(0, 6).map(n => `
                            <div class="notif-item ${n.is_read ? '' : 'unread'}">
                                <div class="notif-title">${escapeHtml(n.title)}</div>
                                <div class="notif-text">${escapeHtml(n.text)}</div>
                                <div class="notif-time">${new Date(n.created_at).toLocaleString('ru-RU')}</div>
                            </div>`).join('')}
                </div>
            </section>
        </div>`;

    const markBtn = document.getElementById('mark-read');
    if (markBtn) {
        markBtn.onclick = async () => {
            await api.post('/notifications/read-all');
            renderDashboard(app);
        };
    }
}

function statusLabel(s) {
    return { new:'Новая', in_progress:'В работе', awaiting:'Ожидает',
             done:'Выполнена', cancelled:'Отменена' }[s] || s;
}
function categoryLabel(c) {
    return { delivery:'Вещи', parcel:'Посылка', walk:'Прогулка',
             talk:'Общение', other:'Другое' }[c] || c;
}
function escapeHtml(s) {
    return (s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}