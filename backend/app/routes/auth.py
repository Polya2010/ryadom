from flask import Blueprint, request, jsonify
from flask_jwt_extended import (create_access_token, create_refresh_token,
                                jwt_required, get_jwt_identity)
from ..database import db
from ..models import User
from ..utils.auth import role_required

auth_bp = Blueprint('auth', __name__)


@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''
    name = (data.get('name') or '').strip()
    role = data.get('role') or 'patient'

    if not email or not password or not name:
        return jsonify({'error': 'Заполните все поля'}), 400
    if role not in ('patient', 'volunteer'):
        return jsonify({'error': 'Неверная роль'}), 400
    if len(password) < 6:
        return jsonify({'error': 'Пароль минимум 6 символов'}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'Email уже зарегистрирован'}), 409

    user = User(
        email=email,
        name=name,
        role=role,
        is_verified=(role == 'volunteer'),
    )
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    access = create_access_token(identity=str(user.id))
    refresh = create_refresh_token(identity=str(user.id))
    return jsonify({'access': access, 'refresh': refresh, 'user': user.to_dict()}), 201


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''
    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({'error': 'Неверный email или пароль'}), 401

    access = create_access_token(identity=str(user.id))
    refresh = create_refresh_token(identity=str(user.id))
    return jsonify({'access': access, 'refresh': refresh, 'user': user.to_dict()})


@auth_bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    uid = int(get_jwt_identity())
    return jsonify({'access': create_access_token(identity=str(uid))})


@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def me():
    user = User.query.get(int(get_jwt_identity()))
    if not user:
        return jsonify({'error': 'Пользователь не найден'}), 404
    return jsonify(user.to_dict())


@auth_bp.route('/verify/<int:uid>', methods=['POST'])
@role_required('coordinator')
def verify_user(uid):
    user = User.query.get_or_404(uid)
    user.is_verified = True
    db.session.commit()
    return jsonify({'ok': True, 'user': user.to_dict()})