import { api } from './api.js';

const PROTECTED = ['/dashboard', '/requests', '/new', '/chat', '/rating', '/leaderboard'];

document.addEventListener('DOMContentLoaded', async () => {
    await renderHeader();
    const path = window.location.pathname;
    if (!api.access && PROTECTED.some(p => path.startsWith(p))) {
        window.location.href = '/auth';
    }
});

async function renderHeader() {
    const nav = document.getElementById('header-nav');
    if (!nav) return;

    if (!api.access) {
        nav.innerHTML = `
            <a href="/auth" class="btn btn-ghost">Войти</a>
            <a href="/auth" class="btn btn-primary">Стать участником</a>`;
        return;
    }

    try {
        const res = await api.get('/auth/me');
        if (!res.ok) throw new Error();
        const user = await res.json();
        nav.innerHTML = `
            <a href="/dashboard" class="nav-link">Кабинет</a>
            <span class="user-badge">${user.name} · ${user.level}</span>
            <button id="logout" class="btn btn-ghost">Выйти</button>`;
        document.getElementById('logout').onclick = () => {
            api.clearTokens();
            window.location.href = '/';
        };
    } catch (e) {
        api.clearTokens();
        window.location.href = '/auth';
    }
}