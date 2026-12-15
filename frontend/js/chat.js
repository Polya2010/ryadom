// chat.js — чат по заявке (REST + Socket.IO)
import { Api, getUser, getToken, escapeHtml, formatDate } from './api.js';

const messagesEl = document.getElementById('chat-messages');
const form = document.getElementById('chat-form');
const input = document.getElementById('chat-text');
const titleEl = document.getElementById('chat-title');

const rid = Number(location.pathname.split('/').pop());
const user = getUser();

async function loadMessages() {
  try {
    const items = await Api.getChat(rid);
    render(items);
  } catch {
    if (messagesEl) messagesEl.innerHTML = `<p class="empty">Нет доступа к чату</p>`;
  }
}

function render(items) {
  if (!messagesEl) return;
  if (!items.length) {
    messagesEl.innerHTML = `<p class="empty">Сообщений пока нет. Напишите первым.</p>`;
    return;
  }
  messagesEl.innerHTML = items.map((m) => {
    const mine = user && m.sender_id === user.id;
    return `<div class="chat-msg ${mine ? 'chat-msg--mine' : ''}">
      <div>${escapeHtml(m.text)}</div>
      <div class="chat-msg__meta">${escapeHtml(m.sender_name || '')} · ${formatDate(m.created_at)}</div>
    </div>`;
  }).join('');
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = (input?.value || '').trim();
  if (!text) return;
  input.value = '';
  try {
    const msg = await Api.sendChat(rid, text);
    if (window.socket) window.socket.emit('chat_message', { request_id: rid, sender_id: user?.id, text: msg.text });
    await loadMessages();
  } catch (e) {
    alert(e.message || 'Не удалось отправить сообщение');
  }
});

if (window.io && getToken()) {
  const socket = window.io();
  window.socket = socket;
  socket.on('connect', () => socket.emit('join', { request_id: rid }));
  socket.on('new_message', () => loadMessages());
}

loadMessages();