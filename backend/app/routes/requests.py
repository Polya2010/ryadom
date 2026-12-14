from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from ..database import db
from ..models import Request, User, Notification
from ..utils.auth import role_required
from ..utils.moderation import contains_stop_words, get_violations

requests_bp = Blueprint('requests', __name__)


@requests_bp.route('', methods=['GET'])
@jwt_required()
def list_requests():
    user = User.query.get(get_jwt_identity())
    q = Request.query

    if user.role == 'patient':
        q = q.filter_by(author_id=user.id)
    elif user.role == 'volunteer':
        q = q.filter(Request.status.in_(['new']))

    category = request.args.get('category')
    if category:
        q = q.filter_by(category=category)

    status = request.args.get('status')
    if status:
        q = q.filter_by(status=status)

    items = q.order_by(Request.created_at.desc()).all()
    return jsonify([r.to_dict() for r in items])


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

    text_to_check = f"{title} {description}"
    if contains_stop_words(text_to_check):
        return jsonify({
            'error': 'В тексте найдены запрещённые слова',
            'violations': get_violations(text_to_check)
        }), 400

    req = Request(
        author_id=get_jwt_identity(),
        title=title, description=description,
        category=category,
        desired_date=datetime.fromisoformat(desired_date).date() if desired_date else None,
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

    volunteer = User.query.get(get_jwt_identity())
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
    uid = get_jwt_identity()
    user = User.query.get(uid)

    if user.role == 'volunteer' and req.volunteer_id == uid:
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
    else:
        return jsonify({'error': 'Нет прав'}), 403

    db.session.commit()
    return jsonify(req.to_dict())


@requests_bp.route('/<int:rid>/cancel', methods=['POST'])
@jwt_required()
def cancel_request(rid):
    req = Request.query.get_or_404(rid)
    uid = get_jwt_identity()
    user = User.query.get(uid)

    if user.role == 'patient' and req.author_id == uid:
        req.status = 'cancelled'
    elif user.role == 'volunteer' and req.volunteer_id == uid:
        req.volunteer_id = None
        req.status = 'new'
    else:
        return jsonify({'error': 'Нет прав'}), 403

    db.session.commit()
    return jsonify(req.to_dict())