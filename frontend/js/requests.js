// requests.js — карточки заявок + модалки (просмотр, подтверждение, отказ, чат, поддержка)
import {
  Api, getUser, escapeHtml, formatDate, formatDateLong,
  STATUS_LABELS, CATEGORY_LABELS
} from './api.js';

const user = getUser();

/* ============================================================
   Утилиты модалок
   ============================================================ */
function closeModal(modal) {
  if (modal) modal.classList.remove('is-open');
  if (!document.querySelector('.dm.is-open')) document.body.style.overflow = '';
}
function openModal(modal) {
  modal.classList.add('is-open');
  document.body.style.overflow = 'hidden';
}

function makeModal(id, innerHTML, opts = {}) {
  let modal = document.getElementById(id);
  if (modal) modal.remove();
  modal = document.createElement('div');
  modal.id = id;
  modal.className = 'dm';
  modal.innerHTML = `<div class="dm__card ${opts.cardClass || ''}">
      <button type="button" class="dm__close" aria-label="Закрыть">✕</button>
      ${innerHTML}
    </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(modal); });
  modal.querySelector('.dm__close').addEventListener('click', () => closeModal(modal));
  modal.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(modal); });
  return modal;
}

/* ============================================================
   Модалка «Открыть заявку» — детали
   ============================================================ */
async function openDetails(id) {
  let req;
  try { req = await Api.getRequest(id); }
  catch (e) { alert(e.message || 'Не удалось открыть заявку'); return; }

  const detail = (label, value) => {
    const v = value && String(value).trim() ? escapeHtml(value) : '<span class="dm-empty">—</span>';
    return `<dt>${label}</dt><dd>${v}</dd>`;
  };

  const isMine = user && req.author_id === user.id;
  const isVol = user && req.volunteer_id === user.id;

  let actionHtml = '';
  if (user?.role === 'patient' && isMine && !['done','cancelled'].includes(req.status)) {
    actionHtml = `<button type="button" class="dm__btn dm__btn--danger" data-detail-action="cancel">Отменить заявку</button>`;
  }
  if (user?.role === 'volunteer' && isVol) {
    actionHtml = `<div class="dm__btn-row">
      <button type="button" class="dm__btn dm__btn--primary" data-detail-action="complete">Отметить выполненной</button>
      <button type="button" class="dm__btn dm__btn--danger" data-detail-action="refuse">Отказаться</button>
    </div>`;
  }

  const modal = makeModal('modal-detail', `
    <p class="dm__eyebrow">${escapeHtml(CATEGORY_LABELS[req.category] || req.category || 'Заявка')}</p>
    <h2 class="dm__title">${escapeHtml(req.title || '')}</h2>
    <dl class="dm-details">
      ${detail('Статус', STATUS_LABELS[req.status] || req.status)}
      ${req.desired_date ? detail('Желаемая дата', formatDateLong(req.desired_date)) : ''}
      ${detail('Создана', formatDateLong(req.created_at))}
      ${detail('Описание', req.description)}
      ${req.coordination ? detail('Как согласовать передачу', req.coordination) : ''}
      ${req.wishes ? detail('Дополнительные пожелания', req.wishes) : ''}
    </dl>
    ${actionHtml}
  `);

  modal.querySelectorAll('[data-detail-action]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const act = btn.dataset.detailAction;
      if (act === 'cancel') {
        if (!confirm('Отменить заявку?')) return;
        try { await Api.cancelRequest(req.id); } catch (e) { alert(e.message); return; }
        closeModal(modal); reloadAll(); return;
      }
      if (act === 'complete') { closeModal(modal); openConfirmComplete(req); return; }
      if (act === 'refuse') { closeModal(modal); openConfirmRefuse(req); return; }
    });
  });

  openModal(modal);
}

/* ============================================================
   Модалка «Отметить заявку выполненной?»
   ============================================================ */
function openConfirmComplete(req) {
  const modal = makeModal('modal-confirm-complete', `
    <h2 class="dm__title">Отметить заявку выполненной?</h2>
    <p class="dm__sub">Пациент получит уведомление, что заявка «${escapeHtml(req.title || '')}» выполнена.</p>
    <div class="dm__btn-row">
      <button type="button" class="dm__btn dm__btn--primary" data-confirm="yes">Отметить выполненной</button>
      <button type="button" class="dm__btn" data-confirm="no">Отмена</button>
    </div>
  `, { cardClass: 'dm__card--confirm' });

  modal.querySelector('[data-confirm="yes"]').addEventListener('click', async () => {
    try { await Api.completeRequest(req.id); } catch (e) { alert(e.message); return; }
    closeModal(modal); reloadAll();
  });
  modal.querySelector('[data-confirm="no"]').addEventListener('click', () => closeModal(modal));
  openModal(modal);
}

/* ============================================================
   Модалка «Отказаться от заявки?»
   ============================================================ */
function openConfirmRefuse(req) {
  const modal = makeModal('modal-confirm-refuse', `
    <h2 class="dm__title">Отказаться от заявки?</h2>
    <p class="dm__sub">Заявка «${escapeHtml(req.title || '')}» вернётся в список доступных, и пациент получит уведомление.</p>
    <div class="dm__btn-row">
      <button type="button" class="dm__btn dm__btn--primary" data-confirm="yes">Отказаться</button>
      <button type="button" class="dm__btn" data-confirm="no">Отмена</button>
    </div>
  `, { cardClass: 'dm__card--confirm' });

  modal.querySelector('[data-confirm="yes"]').addEventListener('click', async () => {
    try { await Api.cancelRequest(req.id); } catch (e) { alert(e.message); return; }
    closeModal(modal); reloadAll();
  });
  modal.querySelector('[data-confirm="no"]').addEventListener('click', () => closeModal(modal));
  openModal(modal);
}

/* ============================================================
   Модалка «Личный чат по заявке»
   ============================================================ */
async function openChat(req) {
  const peerName = user?.id === req.author_id
    ? (req.volunteer?.name || 'Волонтёр')
    : (req.author?.name || 'Пациент');
  const peerRole = user?.id === req.author_id ? 'волонтёр' : 'пациент';
  const initial = (peerName || '?').trim().charAt(0).toUpperCase();

  const modal = makeModal('modal-chat', `
    <p class="dm__eyebrow">Личный чат по заявке</p>
    <h2 class="dm__title">${escapeHtml(req.title || '')}</h2>
    <div class="dm-chat__head">
      <span class="dm-chat__avatar">${escapeHtml(initial)}</span>
      <div>
        <p class="dm-chat__who">${escapeHtml(peerName)}</p>
        <p class="dm-chat__role">${peerRole} · заявка «${escapeHtml(req.title || '')}»</p>
      </div>
    </div>
    <div class="dm-chat__messages" id="dm-chat-messages">
      <p class="dm-chat__empty">Сообщений пока нет. Напишите первым — например, уточните удобное время передачи.</p>
    </div>
    <form class="dm-chat__form" id="dm-chat-form">
      <textarea class="dm-chat__input" id="dm-chat-input" placeholder="Напишите сообщение..."></textarea>
      <button type="submit" class="dm-chat__send">Отправить</button>
    </form>
    <div class="dm-warn">Не отправляйте диагнозы, документы и номер палаты. Чат видят только вы, второй участник заявки и координатор проекта.</div>
  `, { cardClass: 'dm__card--chat' });

  const messagesEl = modal.querySelector('#dm-chat-messages');
  const form = modal.querySelector('#dm-chat-form');
  const input = modal.querySelector('#dm-chat-input');

  async function loadMessages() {
    try {
      const items = await Api.getChat(req.id);
      if (!items.length) {
        messagesEl.innerHTML = `<p class="dm-chat__empty">Сообщений пока нет. Напишите первым — например, уточните удобное время передачи.</p>`;
        return;
      }
      messagesEl.innerHTML = items.map((m) => {
        const mine = m.sender_id === user.id;
        return `<div class="dm-chat__msg ${mine ? 'dm-chat__msg--mine' : ''}">
          <div>${escapeHtml(m.text)}</div>
          <div class="dm-chat__meta">${escapeHtml(m.sender_name || '')} · ${formatDate(m.created_at)}</div>
        </div>`;
      }).join('');
      messagesEl.scrollTop = messagesEl.scrollHeight;
    } catch (e) {
      messagesEl.innerHTML = `<p class="dm-chat__empty">Нет доступа к чату.</p>`;
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    try { await Api.sendChat(req.id, text); await loadMessages(); }
    catch (e) { alert(e.message || 'Не удалось отправить сообщение'); }
  });

  openModal(modal);
  loadMessages();
}

/* ============================================================
   Модалка «Обратиться в поддержку»
   ============================================================ */
export function openSupportModal(requestId) {
  let modal = document.getElementById('support-modal');
  if (modal) modal.remove();

  modal = document.createElement('div');
  modal.id = 'support-modal';
  modal.className = 'dm';
  modal.innerHTML = `
    <div class="dm__card" style="width:min(560px,100%)">
      <button type="button" class="dm__close" aria-label="Закрыть">✕</button>
      <p class="dm__eyebrow">Служба поддержки</p>
      <h2 class="dm__title">Что-то пошло не так?</h2>
      <p class="dm__sub">Опишите ситуацию — координатор свяжется с вами и поможет решить вопрос по заявке.</p>
      <form class="dash-modal__form" id="support-form">
        <input type="hidden" name="request_id">
        <div>
          <label class="dash-modal__label" for="s-subject">Тема *</label>
          <input class="dash-modal__input" id="s-subject" name="subject" required>
        </div>
        <div>
          <label class="dash-modal__label" for="s-text">Описание *</label>
          <textarea class="dash-modal__input" id="s-text" name="text" required></textarea>
        </div>
        <button type="submit" class="dash-modal__submit">Отправить обращение</button>
        <div class="dash-modal__error" id="support-error"></div>
      </form>
    </div>`;
  document.body.appendChild(modal);

  const close = () => {
    modal.classList.remove('is-open');
    if (!document.querySelector('.dm.is-open')) document.body.style.overflow = '';
  };
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  modal.querySelector('.dm__close').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('is-open')) close(); });

  const rid = modal.querySelector('[name="request_id"]');
  if (rid) rid.value = requestId || '';

  modal.querySelector('#support-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = modal.querySelector('#support-error');
    err.textContent = '';
    const fd = new FormData(e.target);
    try {
      await Api.support({
        request_id: fd.get('request_id') ? Number(fd.get('request_id')) : null,
        subject: fd.get('subject'),
        text: fd.get('text'),
      });
      close();
      alert('Обращение отправлено. Координатор свяжется с вами.');
    } catch (ex) {
      err.textContent = ex.message || 'Не удалось отправить обращение';
    }
  });

  modal.classList.add('is-open');
  document.body.style.overflow = 'hidden';
}

/* ============================================================
   Рендер карточек на /requests (если контейнер есть)
   ============================================================ */
const listEl = document.getElementById('request-list');

function reloadAll() {
  if (listEl) loadRequestsPage();
  document.dispatchEvent(new CustomEvent('requests:reload'));
}

let loadRequestsPage = null;

if (listEl) {
  const fCategory = document.getElementById('f-category');
  const fStatus = document.getElementById('f-status');
  const fDate = document.getElementById('f-date');
  const newBtn = document.getElementById('btn-new');

  if (user && user.role === 'patient' && newBtn) newBtn.classList.remove('hidden');

  loadRequestsPage = async function () {
    listEl.innerHTML = `<p class="empty"><span class="loading"></span>Загрузка...</p>`;
    try {
      const items = await Api.listRequests({
        category: fCategory?.value || '',
        status: fStatus?.value || ''
      });
      const filtered = fDate?.value
        ? items.filter((r) => !r.desired_date || r.desired_date === fDate.value)
        : items;
      renderCards(filtered);
    } catch {
      listEl.innerHTML = `<p class="empty">Не удалось загрузить заявки</p>`;
    }
  };

  function renderCards(items) {
    if (!items.length) {
      listEl.innerHTML = `<p class="empty">Заявок пока нет</p>`;
      return;
    }
    listEl.innerHTML = items.map(requestCard).join('');
    bindCards(listEl);
  }

  [fCategory, fStatus, fDate].forEach((el) => el?.addEventListener('change', loadRequestsPage));
  loadRequestsPage();
}

/* ============================================================
   Карточка (используется и на /requests, и на /dashboard)
   ============================================================ */
export function requestCard(r) {
  const isVolunteer = user?.role === 'volunteer';
  const isPatient = user?.role === 'patient';
  const iAmVolunteer = isVolunteer && r.volunteer_id === user.id;
  const iAmAuthor = isPatient && r.author_id === user.id;

  const actions = [];
  if (isVolunteer && r.status === 'new') {
    actions.push(`<button class="btn-mini btn-mini--primary" data-action="take" data-id="${r.id}">Взять в работу</button>`);
  }
  if (iAmVolunteer && r.status === 'in_progress') {
    actions.push(`<button class="btn-mini" data-action="open" data-id="${r.id}">Открыть заявку</button>`);
    actions.push(`<button class="btn-mini" data-action="chat" data-id="${r.id}">Написать пациенту</button>`);
    actions.push(`<button class="btn-mini btn-mini--primary" data-action="complete" data-id="${r.id}">Отметить как выполненную</button>`);
    actions.push(`<button class="btn-mini" data-action="support" data-id="${r.id}">Запросить согласование</button>`);
    actions.push(`<button class="btn-mini btn-mini--danger" data-action="refuse" data-id="${r.id}">Не могу выполнить</button>`);
  }
  if (iAmVolunteer && r.status === 'awaiting') {
    actions.push(`<button class="btn-mini" data-action="open" data-id="${r.id}">Открыть заявку</button>`);
    actions.push(`<button class="btn-mini" data-action="chat" data-id="${r.id}">Написать пациенту</button>`);
    actions.push(`<button class="btn-mini btn-mini--danger" data-action="support" data-id="${r.id}">В поддержку</button>`);
  }
  if (iAmAuthor && r.status === 'new') {
    actions.push(`<button class="btn-mini" data-action="open" data-id="${r.id}">Открыть заявку</button>`);
    actions.push(`<button class="btn-mini btn-mini--danger" data-action="cancel" data-id="${r.id}">Отменить заявку</button>`);
  }
  if (iAmAuthor && r.status === 'in_progress') {
    actions.push(`<button class="btn-mini" data-action="open" data-id="${r.id}">Открыть заявку</button>`);
    actions.push(`<button class="btn-mini" data-action="chat" data-id="${r.id}">Написать волонтёру</button>`);
    actions.push(`<button class="btn-mini btn-mini--danger" data-action="support" data-id="${r.id}">В поддержку</button>`);
    actions.push(`<button class="btn-mini btn-mini--danger" data-action="cancel" data-id="${r.id}">Отменить</button>`);
  }
  if (iAmAuthor && r.status === 'awaiting') {
    actions.push(`<button class="btn-mini btn-mini--primary" data-action="confirm" data-id="${r.id}">Подтвердить выполнение</button>`);
    actions.push(`<button class="btn-mini" data-action="chat" data-id="${r.id}">Написать волонтёру</button>`);
    actions.push(`<button class="btn-mini btn-mini--danger" data-action="support" data-id="${r.id}">В поддержку</button>`);
  }
  if (r.status === 'done') {
    actions.push(`<button class="btn-mini" data-action="open" data-id="${r.id}">Открыть заявку</button>`);
    if (iAmAuthor) actions.push(`<a class="btn-mini" href="/rating?request_id=${r.id}">Оценить</a>`);
    if (iAmVolunteer) actions.push(`<button class="btn-mini" data-action="chat" data-id="${r.id}">Написать пациенту</button>`);
  }

  let hint = 'Не просите диагноз, документы и номер палаты.';
  if (isPatient) {
    if (r.status === 'new') hint = 'Волонтёр пока не откликнулся. Заявка видна участникам платформы.';
    else if (r.status === 'in_progress') hint = `Волонтёр: ${escapeHtml(r.volunteer?.name || '—')}. Можно написать ему в чат.`;
    else if (r.status === 'awaiting') hint = 'Волонтёр отметил заявку выполненной. Подтвердите выполнение.';
    else if (r.status === 'done') hint = 'Заявка выполнена. Спасибо!';
  } else if (isVolunteer && r.status !== 'new') {
    hint = `Пациент: ${escapeHtml(r.author?.name || '—')}. ${hint}`;
  }

  return `
    <article class="dash-card" data-id="${r.id}">
      <span class="status status-${r.status}">${STATUS_LABELS[r.status] || r.status}</span>
      <h3 class="dash-card__title">${escapeHtml(r.title || '')}</h3>
      <p class="dash-card__meta">
        <span>Категория: <b>${CATEGORY_LABELS[r.category] || r.category}</b></span>
        ${r.desired_date ? `<span>Желаемая дата: <b>${formatDateLong(r.desired_date)}</b></span>` : ''}
        <span>Создана: <b>${formatDateLong(r.created_at)}</b></span>
      </p>
      <p class="dash-card__text">${escapeHtml(r.description || '')}</p>
      <p class="dash-card__hint">${hint}</p>
      <div class="dash-card__actions">${actions.join('')}</div>
    </article>`;
}

/* ============================================================
   Делегирование действий в карточках
   ============================================================ */
export function bindCards(root) {
  root.querySelectorAll('[data-action]').forEach((btn) => {
    if (btn.dataset.bound) return;
    btn.dataset.bound = '1';
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.id);
      const act = btn.dataset.action;

      if (act === 'open') return openDetails(id);
      if (act === 'chat') {
        try { const req = await Api.getRequest(id); openChat(req); }
        catch (e) { alert(e.message); }
        return;
      }
      if (act === 'support') { openSupportModal(id); return; }

      if (act === 'take') {
        try { await Api.takeRequest(id); } catch (e) { alert(e.message); return; }
        return reloadAll();
      }
      if (act === 'complete') {
        try { const req = await Api.getRequest(id); openConfirmComplete(req); }
        catch (e) { alert(e.message); }
        return;
      }
      if (act === 'refuse') {
        try { const req = await Api.getRequest(id); openConfirmRefuse(req); }
        catch (e) { alert(e.message); }
        return;
      }
      if (act === 'confirm') {
        try { const req = await Api.getRequest(id); openConfirmComplete(req); }
        catch (e) { alert(e.message); }
        return;
      }
      if (act === 'cancel') {
        if (!confirm('Отменить заявку?')) return;
        try { await Api.cancelRequest(id); } catch (e) { alert(e.message); return; }
        return reloadAll();
      }
    });
  });
}