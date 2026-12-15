from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from ..models import User, UserAchievement, Achievement, Request

leaderboard_bp = Blueprint('leaderboard', __name__)


@leaderboard_bp.route('', methods=['GET'])
@jwt_required()
def leaderboard():
    top = User.query.filter_by(role='volunteer')\
        .order_by(User.xp.desc()).limit(50).all()

    result = []
    for u in top:
        done_count = Request.query.filter_by(
            volunteer_id=u.id, status='done'
        ).count()
        result.append({
            'id': u.id,
            'name': u.name,
            'xp': u.xp,
            'level': u.level,
            'done_count': done_count,
        })
    return jsonify(result)


@leaderboard_bp.route('/achievements', methods=['GET'])
@jwt_required()
def my_achievements():
    uid = int(get_jwt_identity())
    earned = {ua.achievement_id for ua in
              UserAchievement.query.filter_by(user_id=uid).all()}
    all_achs = Achievement.query.all()
    return jsonify([{
        'id': a.id, 'code': a.code, 'title': a.title,
        'description': a.description, 'earned': a.id in earned
    } for a in all_achs])