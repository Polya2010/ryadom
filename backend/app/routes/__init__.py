from .auth import auth_bp
from .requests import requests_bp
from .chat import chat_bp, register_socket_events
from .ratings import ratings_bp
from .notifications import notifications_bp
from .leaderboard import leaderboard_bp
from .extra import extra_bp


def register_routes(app, socketio):
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(requests_bp, url_prefix='/api/requests')
    app.register_blueprint(chat_bp, url_prefix='/api/chat')
    app.register_blueprint(ratings_bp, url_prefix='/api/ratings')
    app.register_blueprint(notifications_bp, url_prefix='/api/notifications')
    app.register_blueprint(leaderboard_bp, url_prefix='/api/leaderboard')
    app.register_blueprint(extra_bp)
    register_socket_events(socketio)