import { api } from './api.js';

export async function renderChat(app, match) {
    const rid = location.pathname.split('/').pop();
    const res = await api.get(`/chat/request/${rid}`);
    if (!res.ok) { app.innerHTML = '<p>Нет доступа к чату</p>'; return; }
    const messages = await res.json();

    app.innerHTML = `
        <div class="container narrow chat-container">
            <div class="chat-header">
                <a href="/requests" data-route="/requests" class="back">← К заявкам</a>
                <h2>Чат по заявке #${rid}</h2>
            </div>
            <div class="chat-messages" id="chat-messages"></div>
            <form class="chat-input" id="chat-form">
                <input type="text" id="chat-text" placeholder="Сообщение..." autocomplete="off">
                <button type="submit" class="btn btn-primary">Отправить</button>
            </form>
        </div>`;

    const list = document.getElementById('chat-messages');
    const renderMsgs = (msgs) => {
        list.innerHTML = msgs.map(m => `
            <div class="message ${m.sender_id === me.id ? 'mine' : ''}">
                <div class="message-author">${m.sender_name}</div>
                <div class="message-text">${escapeHtml(m.text)}</div>
                <div class="message-time">${new Date(m.created_at).toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit'})}</div>
            </div>`).join('');
        list.scrollTop = list.scrollHeight;
    };

    const me = await (await api.get('/auth/me')).json();
    renderMsgs(messages);

    // WebSocket
    const socket = io('http://localhost:5000');
    socket.on('connect', () => {
        socket.emit('join', { request_id: rid });
    });
    socket.on('new_message', (msg) => {
        messages.push(msg);
        renderMsgs(messages);
    });

    document.getElementById('chat-form').onsubmit = (e) => {
        e.preventDefault();
        const input = document.getElementById('chat-text');
        const text = input.value.trim();
        if (!text) return;
        socket.emit('chat_message', { request_id: rid, sender_id: me.id, text });
        input.value = '';
    };

    window.addEventListener('beforeunload', () => {
        socket.emit('leave', { request_id: rid });
        socket.disconnect();
    });
}

function escapeHtml(s) {
    return (s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}