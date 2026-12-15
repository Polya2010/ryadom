from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from sqlalchemy import or_
from ..database import db
from ..models import Request, User, Notification
from ..utils.auth import role_required
from ..utils.moderation import contains_stop_words, get_violations
from ..utils.gamification import add_xp

requests_bp = Blueprint('requests', __name__)


@requests_bp.route('', methods=['GET'])
@jwt_required()
def list_requests():
    user = User.query.get(int(get_jwt_identity()))
    q = Request.query

    if user.role == 'patient':
        q = q.filter_by(author_id=user.id)
    elif user.role == 'volunteer':
        q = q.filter(or_(
            Request.status == 'new',
            Request.volunteer_id == user.id
        ))
    # coordinator видит всё

    category = request.args.get('category')
    if category:
        q = q.filter_by(category=category)

    status = request.args.get('status')
    if status:
        q = q.filter_by(status=status)

    items = q.order_by(Request.created_at.desc()).all()
    return jsonify([r.to_dict() for r in items])


@requests_bp.route('/<int:rid>', methods=['GET'])
@jwt_required()
def get_request(rid):
    user = User.query.get(int(get_jwt_identity()))
    req = Request.query.get_or_404(rid)
    if user.role == 'patient' and req.author_id != user.id:
        return jsonify({'error': 'Нет доступа'}), 403
    if user.role == 'volunteer' and req.volunteer_id not in (None, user.id) and req.status != 'new':
        return jsonify({'error': 'Нет доступа'}), 403
    return jsonify(req.to_dict())


@requests_bp.route('', methods=['POST'])
@role_required('patient')
def create_request():
    data = request.get_json() or {}
    title = (data.get('title') or '').strip()
    description = (data.get('description') or '').strip()
    category = data.get('category')
    desired_date = data.get('desired_date')

    if not title or not description or not category:
        return jsonify({'error': 'Заполните обязательные поля'}), 400

    text_to_check = f"{title} {description} {data.get('coordination') or ''} {data.get('wishes') or ''}"
    if contains_stop_words(text_to_check):
        return jsonify({
            'error': 'В тексте найдены запрещённые слова',
            'violations': get_violations(text_to_check)
        }), 400

    parsed_date = None
    if desired_date:
        try:
            parsed_date = datetime.fromisoformat(desired_date).date()
        except (ValueError, TypeError):
            return jsonify({'error': 'Неверный формат даты'}), 400

    req = Request(
        author_id=int(get_jwt_identity()),
        title=title,
        description=description,
        category=category,
        desired_date=parsed_date,
        coordination=(data.get('coordination') or '').strip() or None,
        wishes=(data.get('wishes') or '').strip() or None,
        status='new'
    )
    db.session.add(req)
    db.session.commit()
    return jsonify(req.to_dict()), 201


@requests_bp.route('/<int:rid>/take', methods=['POST'])
@role_required('volunteer')
def take_request(rid):
    req = Request.query.get_or_404(rid)
    if req.status != 'new':
        return jsonify({'error': 'Заявка уже занята'}), 409
    if req.author_id == int(get_jwt_identity()):
        return jsonify({'error': 'Нельзя взять свою заявку'}), 400

    volunteer = User.query.get(int(get_jwt_identity()))
    if not volunteer.is_verified:
        return jsonify({'error': 'Пройдите верификацию'}), 403

    req.volunteer_id = volunteer.id
    req.status = 'in_progress'
    db.session.add(Notification(
        user_id=req.author_id,
        title='Волонтёр откликнулся',
        text=f'{volunteer.name} взял вашу заявку в работу',
        type='request'
    ))
    db.session.commit()
    return jsonify(req.to_dict())


@requests_bp.route('/<int:rid>/complete', methods=['POST'])
@jwt_required()
def complete_request(rid):
    req = Request.query.get_or_404(rid)
    uid = int(get_jwt_identity())
    user = User.query.get(uid)

    if user.role == 'volunteer' and req.volunteer_id == uid:
        if req.status not in ('in_progress', 'awaiting'):
            return jsonify({'error': 'Заявка в этом статусе не может быть завершена'}), 400
        req.status = 'awaiting'
        db.session.add(Notification(
            user_id=req.author_id,
            title='Подтвердите выполнение',
            text='Волонтёр отметил заявку как выполненную',
            type='request'
        ))
    elif user.role == 'patient' and req.author_id == uid:
        if req.status != 'awaiting':
            return jsonify({'error': 'Заявка ещё не отмечена волонтёром'}), 400
        req.status = 'done'
        if req.volunteer_id:
            volunteer = User.query.get(req.volunteer_id)
            add_xp(volunteer, 10, f'Выполнена заявка №{rid}')
    else:
        return jsonify({'error': 'Нет прав'}), 403

    db.session.commit()
    return jsonify(req.to_dict())


@requests_bp.route('/<int:rid>/cancel', methods=['POST'])
@jwt_required()
def cancel_request(rid):
    req = Request.query.get_or_404(rid)
    uid = int(get_jwt_identity())
    user = User.query.get(uid)

    if user.role == 'patient' and req.author_id == uid:
        if req.status == 'done':
            return jsonify({'error': 'Заявка уже выполнена'}), 400
        req.status = 'cancelled'
    elif user.role == 'volunteer' and req.volunteer_id == uid:
        if req.status not in ('in_progress', 'awaiting'):
            return jsonify({'error': 'Эту заявку уже нельзя отменить'}), 400
        req.volunteer_id = None
        req.status = 'new'
        db.session.add(Notification(
            user_id=req.author_id,
            title='Волонтёр освободил заявку',
            text='Заявка снова доступна другим волонтёрам',
            type='request'
        ))
    else:
        return jsonify({'error': 'Нет прав'}), 403

    db.session.commit()
    return jsonify(req.to_dict())