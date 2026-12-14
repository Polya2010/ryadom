import { api } from './api.js';

export async function renderRequestList(app) {
    const res = await api.get('/requests');
    const list = await res.json();
    const me = await (await api.get('/auth/me')).json();

    app.innerHTML = `
        <div class="container">
            <div class="page-header">
                <h1>Заявки</h1>
                ${me.role === 'patient' ? '<a href="/new" data-route="/new" class="btn btn-primary">+ Новая заявка</a>' : ''}
            </div>
            <div class="filters">
                <select id="f-category">
                    <option value="">Все категории</option>
                    <option value="delivery">Передача вещей</option>
                    <option value="parcel">Доставка посылки</option>
                    <option value="walk">Прогулка</option>
                    <option value="talk">Общение</option>
                    <option value="other">Другое</option>
                </select>
                <select id="f-status">
                    <option value="">Все статусы</option>
                    <option value="new">Новые</option>
                    <option value="in_progress">В работе</option>
                    <option value="awaiting">Ожидает подтверждения</option>
                    <option value="done">Выполнены</option>
                </select>
            </div>
            <div class="request-list" id="request-list"></div>
        </div>`;

    const render = (items) => {
        const el = document.getElementById('request-list');
        if (!items.length) { el.innerHTML = '<p class="empty">Заявок нет</p>'; return; }
        el.innerHTML = items.map(r => `
            <div class="request-card" data-id="${r.id}">
                <div class="request-header">
                    <span class="badge badge-${r.category}">${categoryLabel(r.category)}</span>
                    <span class="status status-${r.status}">${statusLabel(r.status)}</span>
                </div>
                <h3>${escapeHtml(r.title)}</h3>
                <p>${escapeHtml(r.description)}</p>
                <div class="request-meta">
                    ${r.desired_date ? `📅 ${r.desired_date}` : ''}
                    ${r.volunteer ? `👤 ${r.volunteer.name}` : ''}
                </div>
                <div class="request-actions">
                    ${me.role === 'volunteer' && r.status === 'new'
                        ? `<button class="btn btn-primary" data-action="take" data-id="${r.id}">Взять в работу</button>` : ''}
                    ${me.role === 'volunteer' && r.status === 'in_progress'
                        ? `<button class="btn btn-success" data-action="complete" data-id="${r.id}">Выполнено</button>` : ''}
                    ${me.role === 'patient' && r.status === 'awaiting'
                        ? `<button class="btn btn-success" data-action="confirm" data-id="${r.id}">Подтвердить</button>` : ''}
                    <a href="/chat/${r.id}" data-route="/chat/${r.id}" class="btn btn-ghost">Чат</a>
                </div>
            </div>`).join('');
    };

    render(list);

    document.getElementById('f-category').onchange =
    document.getElementById('f-status').onchange = async () => {
        const cat = document.getElementById('f-category').value;
        const st = document.getElementById('f-status').value;
        const url = `/requests?category=${cat}&status=${st}`;
        const r = await api.get(url);
        render(await r.json());
    };

    document.getElementById('request-list').onclick = async (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const id = btn.dataset.id, action = btn.dataset.action;
        const endpoint = { take: 'take', complete: 'complete', confirm: 'complete' }[action];
        await api.post(`/requests/${id}/${endpoint}`);
        const r = await api.get('/requests');
        render(await r.json());
    };
}

export async function renderRequestForm(app) {
    app.innerHTML = `
        <div class="container narrow">
            <h1>Новая заявка</h1>
            <form id="request-form" class="form">
                <label>Коротко о просьбе
                    <input name="title" required maxlength="200">
                </label>
                <label>Категория
                    <select name="category" required>
                        <option value="delivery">Передача вещей</option>
                        <option value="parcel">Доставка посылки</option>
                        <option value="walk">Прогулка</option>
                        <option value="talk">Общение и поддержка</option>
                        <option value="other">Другое</option>
                    </select>
                </label>
                <label>Желаемая дата
                    <input type="date" name="desired_date">
                </label>
                <label>Что нужно сделать?
                    <textarea name="description" rows="5" required></textarea>
                </label>
                <p class="hint">Не указывайте диагнозы, номер палаты и документы.</p>
                <button type="submit" class="btn btn-primary btn-full">Опубликовать</button>
                <div class="form-error" id="form-error"></div>
            </form>
        </div>`;

    document.getElementById('request-form').onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const body = Object.fromEntries(fd);
        const res = await api.post('/requests', body);
        const data = await res.json();
        if (!res.ok) {
            document.getElementById('form-error').textContent =
                data.error + (data.violations ? ` (${data.violations.join(', ')})` : '');
            return;
        }
        location.pathname = '/requests';
    };
}

function categoryLabel(c) {
    return { delivery:'Вещи', parcel:'Посылка', walk:'Прогулка',
             talk:'Общение', other:'Другое' }[c] || c;
}
function statusLabel(s) {
    return { new:'Новая', in_progress:'В работе', awaiting:'Ожидает',
             done:'Выполнена', cancelled:'Отменена' }[s] || s;
}
function escapeHtml(s) {
    return (s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}