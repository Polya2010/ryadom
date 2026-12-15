// leaderboard.js — рейтинг волонтёров + прогресс + ачивки
import { Api, getUser, escapeHtml } from './api.js';

const LEVELS = [
  { name: 'Новичок', xp: 0 },
  { name: 'Активный', xp: 100 },
  { name: 'Опытный', xp: 300 },
  { name: 'Эксперт', xp: 600 },
  { name: 'Легенда', xp: 1000 },
];

const ACH_ICONS = {
  first_step: '😉',
  helper_5: '🤝',
  helper_10: '⭐',
  master: '🏆',
  legend: '👑',
  five_star: '🌟',
  loved: '💗',
  diverse: '🎯',
  mentor: '🤓',
};

const ACH_TITLES = {
  first_step: 'Первые шаги',
  helper_5: 'Надёжный помощник',
  helper_10: 'Опытный волонтёр',
  master: 'Мастер помощи',
  legend: 'Легенда',
  five_star: 'Пятёрка',
  loved: 'Любимец пациентов',
  diverse: 'Разносторонний',
  mentor: 'Наставник',
};

document.addEventListener('DOMContentLoaded', async () => {
  await Promise.all([loadLeaderboard(), loadProgress(), loadAchievements()]);
});

async function loadLeaderboard() {
  const body = document.getElementById('lb-body');
  if (!body) return;
  try {
    const top = await Api.leaderboard();
    if (!top.length) {
      body.innerHTML = '<p class="empty">Пока нет волонтёров в рейтинге</p>';
      return;
    }
    body.innerHTML = top.map((u, i) => {
      const rank = i + 1;
      const rankCls = rank === 1 ? 'lb-rank--gold'
        : rank === 2 ? 'lb-rank--silver'
        : rank === 3 ? 'lb-rank--bronze' : '';
      const requestsCount = u.done_count ?? u.requests_done ?? u.requests ?? 0;
      return `
        <div class="lb-row">
          <span class="lb-rank ${rankCls}">${rank}</span>
          <div class="lb-info">
            <span class="lb-name">${escapeHtml(u.name)}</span>
            <span class="lb-level">${escapeHtml(u.level || 'Новичок')} · ${requestsCount} заявок</span>
          </div>
          <div class="lb-stats">
            <span class="lb-xp">${u.xp}</span>
            <span class="lb-xp-label">XP</span>
          </div>
        </div>`;
    }).join('');
  } catch {
    body.innerHTML = '<p class="empty">Не удалось загрузить рейтинг</p>';
  }
}

async function loadProgress() {
  const el = document.getElementById('lb-user-progress');
  if (!el) return;
  let user = getUser();
  if (!user) {
    try { user = await Api.me(); } catch { user = null; }
  }
  if (!user) {
    el.innerHTML = '<p class="empty">Войдите, чтобы увидеть свой прогресс</p>';
    return;
  }
  const xp = user.xp || 0;
  const current = [...LEVELS].reverse().find((l) => xp >= l.xp) || LEVELS[0];
  const next = LEVELS.find((l) => l.xp > xp);
  const span = next ? (next.xp - current.xp) : 1;
  const passed = xp - current.xp;
  const pct = next ? Math.min(100, Math.round((passed / span) * 100)) : 100;

  el.innerHTML = `
    <div class="progress">
      <div class="progress-level">${escapeHtml(current.name)} · ${xp} XP</div>
      <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div class="progress-next">${next
        ? `До «${escapeHtml(next.name)}»: ${next.xp - xp} XP`
        : 'Максимальный уровень достигнут'}</div>
    </div>`;
}

async function loadAchievements() {
  const el = document.getElementById('lb-user-achievements');
  if (!el) return;
  try {
    const items = await Api.achievements();
    if (!items.length) {
      el.innerHTML = '<p class="empty">Ачивок пока нет</p>';
      return;
    }
    el.innerHTML = items.map((a) => {
      const code = a.code;
      const title = ACH_TITLES[code] || a.title || code;
      const icon = ACH_ICONS[code] || '🏅';
      return `
        <div class="ach ${a.earned ? '' : 'locked'}">
          <div class="ach-icon">${icon}</div>
          <div class="ach-name">${escapeHtml(title)}</div>
        </div>`;
    }).join('');
  } catch {
    el.innerHTML = '<p class="empty">Не удалось загрузить ачивки</p>';
  }
}