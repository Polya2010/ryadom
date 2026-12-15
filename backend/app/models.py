from .database import db
from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash


class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    role = db.Column(db.String(20), nullable=False)  # patient | volunteer | coordinator
    is_verified = db.Column(db.Boolean, default=False)
    xp = db.Column(db.Integer, default=0)
    level = db.Column(db.String(20), default='Новичок')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def update_level(self):
        if self.xp >= 1000: self.level = 'Легенда'
        elif self.xp >= 600: self.level = 'Эксперт'
        elif self.xp >= 300: self.level = 'Опытный'
        elif self.xp >= 100: self.level = 'Активный'
        else: self.level = 'Новичок'

    def to_dict(self):
        return {
            'id': self.id, 'email': self.email, 'name': self.name,
            'role': self.role, 'is_verified': self.is_verified,
            'xp': self.xp, 'level': self.level,
        }

    def to_public(self):
        return {
            'id': self.id, 'name': self.name, 'role': self.role,
            'level': self.level, 'xp': self.xp,
        }


class Request(db.Model):
    __tablename__ = 'requests'
    id = db.Column(db.Integer, primary_key=True)
    author_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    volunteer_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(50), nullable=False)
    desired_date = db.Column(db.Date, nullable=True)
    coordination = db.Column(db.Text, nullable=True)
    wishes = db.Column(db.Text, nullable=True)
    status = db.Column(db.String(20), default='new')
    # new → in_progress → awaiting → done | cancelled
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    author = db.relationship('User', foreign_keys=[author_id])
    volunteer = db.relationship('User', foreign_keys=[volunteer_id])

    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'description': self.description,
            'category': self.category,
            'desired_date': self.desired_date.isoformat() if self.desired_date else None,
            'coordination': self.coordination,
            'wishes': self.wishes,
            'status': self.status,
            'author_id': self.author_id,
            'volunteer_id': self.volunteer_id,
            'author': self.author.to_public() if self.author else None,
            'volunteer': self.volunteer.to_public() if self.volunteer else None,
            'created_at': self.created_at.isoformat(),
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }


class Message(db.Model):
    __tablename__ = 'messages'
    id = db.Column(db.Integer, primary_key=True)
    request_id = db.Column(db.Integer, db.ForeignKey('requests.id'), nullable=False, index=True)
    sender_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    text = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    sender = db.relationship('User')
    reads = db.relationship('MessageRead', backref='message', lazy='selectin',
                            cascade='all, delete-orphan')

    def to_dict(self, uid=None):
        if uid is not None:
            is_read = any(r.user_id == uid for r in self.reads)
        else:
            is_read = len(self.reads) > 0
        return {
            'id': self.id,
            'request_id': self.request_id,
            'sender_id': self.sender_id,
            'sender_name': self.sender.name if self.sender else None,
            'text': self.text,
            'created_at': self.created_at.isoformat(),
            'is_read': is_read,
        }


class MessageRead(db.Model):
    __tablename__ = 'message_reads'
    id = db.Column(db.Integer, primary_key=True)
    message_id = db.Column(db.Integer, db.ForeignKey('messages.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    read_at = db.Column(db.DateTime, default=datetime.utcnow)

    __table_args__ = (
        db.UniqueConstraint('message_id', 'user_id', name='uq_message_read'),
    )


class Rating(db.Model):
    __tablename__ = 'ratings'
    id = db.Column(db.Integer, primary_key=True)
    request_id = db.Column(db.Integer, db.ForeignKey('requests.id'), nullable=False)
    volunteer_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    author_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    score = db.Column(db.Integer, nullable=False)
    comment = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    volunteer = db.relationship('User', foreign_keys=[volunteer_id])


class Notification(db.Model):
    __tablename__ = 'notifications'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    title = db.Column(db.String(200), nullable=False)
    text = db.Column(db.Text, nullable=False)
    type = db.Column(db.String(50), default='info')
    is_read = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class Achievement(db.Model):
    __tablename__ = 'achievements'
    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(50), unique=True, nullable=False)
    title = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text)
    required_requests = db.Column(db.Integer, default=0)
    required_xp = db.Column(db.Integer, default=0)


class UserAchievement(db.Model):
    __tablename__ = 'user_achievements'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    achievement_id = db.Column(db.Integer, db.ForeignKey('achievements.id'), nullable=False)
    earned_at = db.Column(db.DateTime, default=datetime.utcnow)

    __table_args__ = (
        db.UniqueConstraint('user_id', 'achievement_id', name='uq_user_achievement'),
    )


class StopWord(db.Model):
    __tablename__ = 'stop_words'
    id = db.Column(db.Integer, primary_key=True)
    word = db.Column(db.String(100), unique=True, nullable=False)


class SupportTicket(db.Model):
    """Обращение в поддержку по заявке (или общее)."""
    __tablename__ = 'support_tickets'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    request_id = db.Column(db.Integer, db.ForeignKey('requests.id'), nullable=True, index=True)
    subject = db.Column(db.String(200), nullable=False)
    text = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(20), default='open')  # open | in_progress | closed
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship('User')
    request = db.relationship('Request')