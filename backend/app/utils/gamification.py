from ..database import db
from ..models import User, UserAchievement, Achievement, Request, Notification


def add_xp(user: User, amount: int, reason: str = ''):
    user.xp += amount
    user.update_level()
    db.session.add(Notification(
        user_id=user.id,
        title=f'+{amount} XP',
        text=reason or 'Вы получили очки опыта',
        type='xp'
    ))
    check_achievements(user)


def check_achievements(user: User):
    if user.role != 'volunteer':
        return
    done = Request.query.filter_by(volunteer_id=user.id, status='done').count()
    earned_codes = {ua.achievement_id for ua in
                    UserAchievement.query.filter_by(user_id=user.id).all()}

    for ach in Achievement.query.all():
        if ach.id in earned_codes:
            continue
        ok = True
        if ach.required_requests and done < ach.required_requests:
            ok = False
        if ach.required_xp and user.xp < ach.required_xp:
            ok = False
        if ok:
            db.session.add(UserAchievement(user_id=user.id, achievement_id=ach.id))
            db.session.add(Notification(
                user_id=user.id,
                title=f'🏆 {ach.title}',
                text=ach.description,
                type='achievement'
            ))