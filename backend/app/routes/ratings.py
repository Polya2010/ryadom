from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from ..database import db
from ..models import Rating, Request, User
from ..utils.gamification import add_xp

ratings_bp = Blueprint('ratings', __name__)


@ratings_bp.route('', methods=['POST'])
@jwt_required()
def create_rating():
    uid = get_jwt_identity()
    data = request.get_json() or {}
    rid = data.get('request_id')
    score = data.get('score')
    comment = data.get('comment') or ''

    req = Request.query.get(rid)
    if not req or req.status != 'done' or req.author_id != uid:
        return jsonify({'error': 'Нельзя оценить'}), 400
    if not (1 <= score <= 5):
        return jsonify({'error': 'Оценка от 1 до 5'}), 400
    if Rating.query.filter_by(request_id=rid).first():
        return jsonify({'error': 'Уже оценено'}), 409

    rating = Rating(request_id=rid, volunteer_id=req.volunteer_id,
                    author_id=uid, score=score, comment=comment)
    db.session.add(rating)

    volunteer = User.query.get(req.volunteer_id)
    xp = 20 + score * 6  # 26..50
    add_xp(volunteer, xp, f'Оценка {score}★ за заявку №{rid}')
    db.session.commit()

    return jsonify({'ok': True, 'volunteer_xp': volunteer.xp}), 201