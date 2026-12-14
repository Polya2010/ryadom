import { api } from './api.js';

export function renderPartners(app) {
    app.innerHTML = `
        <div class="container narrow">
            <h1>Партнёрство</h1>
            <p>Расскажите коротко о вашей организации — команда проекта подготовит ответ.</p>
            <form id="partner-form" class="form">
                <label>Название организации
                    <input name="org" required>
                </label>
                <label>Контактное лицо
                    <input name="contact" required>
                </label>
                <label>Рабочая почта
                    <input type="email" name="email" required>
                </label>
                <label>Направление
                    <select name="direction" required>
                        <option value="state">Государству и фондам</option>
                        <option value="business">Бизнесу и рекламодателям</option>
                        <option value="charity">Частным благотворителям</option>
                    </select>
                </label>
                <label>О сотрудничестве
                    <textarea name="about" rows="4" required></textarea>
                </label>
                <label class="checkbox">
                    <input type="checkbox" required>
                    Согласен на обработку данных
                </label>
                <button type="submit" class="btn btn-primary btn-full">Отправить запрос</button>
                <div class="form-error" id="p-error"></div>
                <div class="form-success" id="p-success"></div>
            </form>
        </div>`;

    document.getElementById('partner-form').onsubmit = (e) => {
        e.preventDefault();
        // Пока просто показываем успех (на сервере эндпоинта нет)
        document.getElementById('p-success').textContent =
            'Спасибо! Мы свяжемся с вами в течение 3 рабочих дней.';
        e.target.reset();
    };
}