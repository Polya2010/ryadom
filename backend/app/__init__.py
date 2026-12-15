import os
from flask import Flask, send_from_directory
from flask_cors import CORS
from flask_socketio import SocketIO
from flask_jwt_extended import JWTManager 
from .database import db, migrate
from .routes import register_routes

socketio = SocketIO()
jwt = JWTManager()


def create_app():
    """Фабрика Flask-приложения"""
    
    # Вычисляем абсолютные пути к папкам фронтенда
    # __file__ = backend/app/__init__.py
    # .. = backend/
    # ../frontend = frontend/
    # ../frontend/pages = frontend/pages/
    BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    FRONTEND_DIR = os.path.abspath(os.path.join(BACKEND_DIR, '..', 'frontend'))
    PAGES_DIR = os.path.join(FRONTEND_DIR, 'pages')

    # Создаём Flask-приложение
    app = Flask(
        __name__,
        static_folder=FRONTEND_DIR,      # CSS, JS, assets раздаются отсюда
        static_url_path='',              # Доступ по /css/main.css, /js/app.js
        template_folder=PAGES_DIR        # HTML-шаблоны лежат здесь
    )

    # Загрузка конфигурации
    app.config.from_object('app.config.Config')

    # Инициализация расширений
    db.init_app(app)
    migrate.init_app(app, db)
    CORS(app, supports_credentials=True)
    socketio.init_app(app, cors_allowed_origins="*", async_mode='eventlet')
    jwt.init_app(app)   

    # Регистрация API-маршрутов
    register_routes(app, socketio)

    # ==================== МАРШРУТЫ ДЛЯ СТРАНИЦ ====================
    
    # Главная страница (index.html лежит в корне frontend/, а не в pages/)
    @app.route('/')
    def index():
        return send_from_directory(FRONTEND_DIR, 'index.html')

    # Страница авторизации
    @app.route('/auth')
    def auth():
        return send_from_directory(PAGES_DIR, 'auth.html')

    # Личный кабинет
    @app.route('/dashboard')
    def dashboard():
        return send_from_directory(PAGES_DIR, 'dashboard.html')

    # Список заявок
    @app.route('/requests')
    def request_list():
        return send_from_directory(PAGES_DIR, 'request_list.html')

    # Форма создания заявки
    @app.route('/new')
    def request_form():
        return send_from_directory(PAGES_DIR, 'request_form.html')

    # Чат по заявке (rid — ID заявки)
    @app.route('/chat/<int:rid>')
    def chat(rid):
        return send_from_directory(PAGES_DIR, 'chat.html')

    # Рейтинг волонтёров
    @app.route('/leaderboard')
    def leaderboard():
        return send_from_directory(PAGES_DIR, 'leaderboard.html')

    # Оценка волонтёра
    @app.route('/rating')
    def rating():
        return send_from_directory(PAGES_DIR, 'rating.html')

    # Партнёрство
    @app.route('/partners')
    def partners():
        return send_from_directory(PAGES_DIR, 'partners.html')

    # Вопросы и ответы
    @app.route('/faq')
    def faq():
        return send_from_directory(PAGES_DIR, 'faq.html')

    # ==================== ИНИЦИАЛИЗАЦИЯ БД ====================
    
    with app.app_context():
        db.create_all()
        _seed_stop_words()
        _seed_achievements()

    return app


def _seed_stop_words():
    """Заполняет таблицу стоп-слов, если она пуста"""
    from .models import StopWord
    
    if StopWord.query.first() is None:
        words = [
            'палата', 'диагноз', 'паспорт', 'снилс', 
            'омс', 'инсульт', 'ампутация'
        ]
        for word in words:
            db.session.add(StopWord(word=word))
        db.session.commit()


def _seed_achievements():
    """Заполняет справочник ачивок, если он пуст"""
    from .models import Achievement
    
    if Achievement.query.first() is None:
        achievements_data = [
            ('first_step', 'Первый шаг', 'Выполнить первую заявку', 1, 0),
            ('helper_5', 'Помощник', 'Выполнить 5 заявок', 5, 0),
            ('helper_10', 'Опытный', 'Выполнить 10 заявок', 10, 0),
            ('legend', 'Легенда', 'Набрать 1000 XP', 0, 1000),
        ]
        
        for code, title, desc, req_requests, req_xp in achievements_data:
            db.session.add(Achievement(
                code=code,
                title=title,
                description=desc,
                required_requests=req_requests,
                required_xp=req_xp
            ))
        db.session.commit()