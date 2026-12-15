from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from ..database import db
from ..models import Notification, User, SupportTicket, Request

extra_bp = Blueprint('extra', __name__)


# ---------- Партнёры ----------
@extra_bp.route('/api/partners', methods=['POST'])
def partners():
    data = request.get_json() or {}
    org = (data.get('org') or '').strip()
    email = (data.get('email') or '').strip()
    if not org or not email:
        return jsonify({'error': 'Заполните обязательные поля'}), 400

    for c in User.query.filter_by(role='coordinator').all():
        db.session.add(Notification(
            user_id=c.id,
            title='Новый партнёрский запрос',
            text=f"{org} — {data.get('direction') or '—'}",
            type='partner',
        ))
    db.session.commit()
    return jsonify({'ok': True}), 201


# ---------- FAQ ----------
@extra_bp.route('/api/faq', methods=['POST'])
def faq_question():
    data = request.get_json() or {}
    question = (data.get('question') or '').strip()
    if not question:
        return jsonify({'error': 'Введите вопрос'}), 400

    for c in User.query.filter_by(role='coordinator').all():
        db.session.add(Notification(
            user_id=c.id,
            title='Новый вопрос из FAQ',
            text=question[:200],
            type='faq',
        ))
    db.session.commit()
    return jsonify({'ok': True}), 201


# ---------- Поддержка ----------
@extra_bp.route('/api/support', methods=['POST'])
@jwt_required()
def create_support_ticket():
    data = request.get_json() or {}
    subject = (data.get('subject') or '').strip()
    text = (data.get('text') or '').strip()
    request_id = data.get('request_id')

    if not subject or not text:
        return jsonify({'error': 'Опишите проблему и укажите тему'}), 400

    uid = int(get_jwt_identity())
    user = User.query.get(uid)

    if request_id:
        req = Request.query.get(int(request_id))
        if not req:
            return jsonify({'error': 'Заявка не найдена'}), 404
        if req.author_id != uid and req.volunteer_id != uid:
            return jsonify({'error': 'Нет доступа к заявке'}), 403

    ticket = SupportTicket(
        user_id=uid,
        request_id=int(request_id) if request_id else None,
        subject=subject,
        text=text,
        status='open',
    )
    db.session.add(ticket)

    # уведомляем координаторов
    for c in User.query.filter_by(role='coordinator').all():
        db.session.add(Notification(
            user_id=c.id,
            title=f'Обращение в поддержку: {subject}',
            text=f'{user.name}: {text[:200]}',
            type='support',
        ))
    db.session.commit()

    return jsonify({'ok': True, 'ticket_id': ticket.id}), 201


@extra_bp.route('/api/support/my', methods=['GET'])
@jwt_required()
def my_support_tickets():
    uid = int(get_jwt_identity())
    items = SupportTicket.query.filter_by(user_id=uid).order_by(SupportTicket.created_at.desc()).all()
    return jsonify([{
        'id': t.id, 'request_id': t.request_id,
        'subject': t.subject, 'text': t.text,
        'status': t.status, 'created_at': t.created_at.isoformat()
    } for t in items])


@extra_bp.route('/api/support/<int:tid>/close', methods=['POST'])
@jwt_required()
def close_support_ticket(tid):
    uid = int(get_jwt_identity())
    user = User.query.get(uid)
    ticket = SupportTicket.query.get_or_404(tid)
    if user.role != 'coordinator' and ticket.user_id != uid:
        return jsonify({'error': 'Нет прав'}), 403
    ticket.status = 'closed'
    db.session.commit()
    return jsonify({'ok': True})