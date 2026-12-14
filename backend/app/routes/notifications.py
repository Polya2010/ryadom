from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from ..database import db
from ..models import Notification

notifications_bp = Blueprint('notifications', __name__)


@notifications_bp.route('', methods=['GET'])
@jwt_required()
def list_notifications():
    uid = get_jwt_identity()
    items = Notification.query.filter_by(user_id=uid)\
        .order_by(Notification.created_at.desc()).limit(50).all()
    return jsonify([{
        'id': n.id, 'title': n.title, 'text': n.text,
        'type': n.type, 'is_read': n.is_read,
        'created_at': n.created_at.isoformat()
    } for n in items])


@notifications_bp.route('/read-all', methods=['POST'])
@jwt_required()
def read_all():
    uid = get_jwt_identity()
    Notification.query.filter_by(user_id=uid, is_read=False)\
        .update({'is_read': True})
    db.session.commit()
    return jsonify({'ok': True})