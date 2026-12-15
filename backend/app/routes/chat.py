from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from flask_socketio import emit, join_room, leave_room
from ..database import db
from ..models import Message, MessageRead, Request, User
from ..utils.moderation import contains_stop_words

chat_bp = Blueprint('chat', __name__)


def _has_access(req, uid):
    return req.author_id == uid or req.volunteer_id == uid


@chat_bp.route('/request/<int:rid>', methods=['GET'])
@jwt_required()
def get_chat(rid):
    uid = int(get_jwt_identity())
    req = Request.query.get_or_404(rid)
    if not _has_access(req, uid):
        return jsonify({'error': 'Нет доступа'}), 403

    msgs = Message.query.filter_by(request_id=rid).order_by(Message.created_at).all()

    for m in msgs:
        if m.sender_id != uid:
            if not MessageRead.query.filter_by(message_id=m.id, user_id=uid).first():
                db.session.add(MessageRead(message_id=m.id, user_id=uid))
    db.session.commit()

    return jsonify([m.to_dict(uid) for m in msgs])


@chat_bp.route('/request/<int:rid>', methods=['POST'])
@jwt_required()
def send_message(rid):
    uid = int(get_jwt_identity())
    req = Request.query.get_or_404(rid)
    if not _has_access(req, uid):
        return jsonify({'error': 'Нет доступа'}), 403

    data = request.get_json() or {}
    text = (data.get('text') or '').strip()
    if not text:
        return jsonify({'error': 'Пустое сообщение'}), 400
    if contains_stop_words(text):
        return jsonify({'error': 'Сообщение содержит запрещённые слова'}), 400

    msg = Message(request_id=rid, sender_id=uid, text=text)
    db.session.add(msg)
    db.session.commit()

    # Уведомление второй стороне
    from ..models import Notification
    other = req.volunteer_id if req.author_id == uid else req.author_id
    if other:
        db.session.add(Notification(
            user_id=other,
            title='Новое сообщение',
            text=f'Новое сообщение по заявке «{req.title}»',
            type='chat'
        ))
        db.session.commit()

    return jsonify(msg.to_dict(uid)), 201


def register_socket_events(socketio):
    @socketio.on('join')
    def on_join(data):
        rid = data.get('request_id')
        if rid:
            join_room(f'request_{rid}')

    @socketio.on('leave')
    def on_leave(data):
        rid = data.get('request_id')
        if rid:
            leave_room(f'request_{rid}')

    @socketio.on('chat_message')
    def on_chat_message(data):
        rid = data.get('request_id')
        uid = data.get('sender_id')
        text = (data.get('text') or '').strip()
        if not rid or not uid or not text:
            return
        if contains_stop_words(text):
            return
        req = Request.query.get(rid)
        if not req or (req.author_id != uid and req.volunteer_id != uid):
            return
        msg = Message(request_id=rid, sender_id=uid, text=text)
        db.session.add(msg)
        db.session.commit()
        emit('new_message', msg.to_dict(uid), room=f'request_{rid}')