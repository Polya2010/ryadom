import { api } from './api.js';

export function renderAuth(app) {
    app.innerHTML = `
        <div class="auth-container">
            <div class="auth-card">
                <div class="tabs">
                    <button class="tab active" data-tab="login">Войти</button>
                    <button class="tab" data-tab="register">Регистрация</button>
                </div>

                <form id="login-form" class="auth-form">
                    <h2>Вход в аккаунт</h2>
                    <input type="email" name="email" placeholder="Email" required>
                    <input type="password" name="password" placeholder="Пароль" required>
                    <button type="submit" class="btn btn-primary btn-full">Войти</button>
                    <div class="auth-error" id="login-error"></div>
                </form>

                <form id="register-form" class="auth-form hidden">
                    <h2>Создать аккаунт</h2>
                    <input type="text" name="name" placeholder="Ваше имя" required>
                    <input type="email" name="email" placeholder="Email" required>
                    <input type="password" name="password" placeholder="Пароль" required minlength="6">
                    <div class="role-picker">
                        <label class="role-option">
                            <input type="radio" name="role" value="patient" checked>
                            <span>Мне нужна помощь</span>
                        </label>
                        <label class="role-option">
                            <input type="radio" name="role" value="volunteer">
                            <span>Хочу помогать</span>
                        </label>
                    </div>
                    <label class="checkbox">
                        <input type="checkbox" required>
                        Согласен с условиями использования
                    </label>
                    <button type="submit" class="btn btn-primary btn-full">Создать аккаунт</button>
                    <div class="auth-error" id="register-error"></div>
                </form>
            </div>
        </div>`;

    initAuth();
}

export function initAuth() {
    document.querySelectorAll('.tab').forEach(tab => {
        tab.onclick = () => {
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const target = tab.dataset.tab;
            document.getElementById('login-form').classList.toggle('hidden', target !== 'login');
            document.getElementById('register-form').classList.toggle('hidden', target !== 'register');
        };
    });

    document.getElementById('login-form').onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const res = await api.post('/auth/login', {
            email: fd.get('email'), password: fd.get('password')
        });
        const data = await res.json();
        if (!res.ok) {
            document.getElementById('login-error').textContent = data.error;
            return;
        }
        api.setTokens(data.access, data.refresh);
        location.pathname = '/';
    };

    document.getElementById('register-form').onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const res = await api.post('/auth/register', {
            name: fd.get('name'), email: fd.get('email'),
            password: fd.get('password'), role: fd.get('role')
        });
        const data = await res.json();
        if (!res.ok) {
            document.getElementById('register-error').textContent = data.error;
            return;
        }
        api.setTokens(data.access, data.refresh);
        location.pathname = '/';
    };
}