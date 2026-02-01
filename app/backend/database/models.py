"""
Модели базы данных для хранения пользователей и статистики
"""
from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, Float, DateTime, Text, ForeignKey, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship

Base = declarative_base()


class Topic(Base):
    """Модель темы (Bash, SQL, и т.д.)"""
    __tablename__ = "topics"
    
    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String(50), unique=True, index=True, nullable=False)  # bash, sql, python
    name = Column(String(100), nullable=False)  # "Bash", "SQL (PostgreSQL)"
    description = Column(Text, nullable=True)
    order = Column(Integer, default=0)  # Порядок отображения
    created_at = Column(DateTime, default=datetime.utcnow)
    
    def __repr__(self):
        return f"<Topic(slug={self.slug}, name={self.name})>"


class User(Base):
    """Модель пользователя (идентификация по cookie)"""
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(64), unique=True, index=True, nullable=False)  # UUID из cookie
    user_agent = Column(Text, nullable=True)
    ip_address = Column(String(45), nullable=True)  # IPv4 или IPv6
    created_at = Column(DateTime, default=datetime.utcnow)
    last_seen = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Связи
    progress = relationship("LessonProgress", back_populates="user", cascade="all, delete-orphan")
    answers = relationship("TaskAnswer", back_populates="user", cascade="all, delete-orphan")
    
    def __repr__(self):
        return f"<User(id={self.id}, session_id={self.session_id[:8]}...)>"


class LessonProgress(Base):
    """Прогресс пользователя по уроку"""
    __tablename__ = "lesson_progress"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    topic_slug = Column(String(50), nullable=False, index=True)  # bash, sql, python
    lesson_id = Column(Integer, nullable=False, index=True)
    current_task_id = Column(Integer, default=1)
    completed = Column(Boolean, default=False)
    started_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
    
    # Связи
    user = relationship("User", back_populates="progress")
    
    def __repr__(self):
        return f"<LessonProgress(user_id={self.user_id}, topic={self.topic_slug}, lesson_id={self.lesson_id}, completed={self.completed})>"


class TaskAnswer(Base):
    """Ответ пользователя на задание с метриками"""
    __tablename__ = "task_answers"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    topic_slug = Column(String(50), nullable=False, index=True)  # bash, sql, python
    lesson_id = Column(Integer, nullable=False, index=True)
    task_id = Column(Integer, nullable=False, index=True)
    
    # Данные ответа
    command = Column(Text, nullable=False)  # Команда, которую ввёл пользователь
    is_correct = Column(Boolean, nullable=False)
    attempt_number = Column(Integer, nullable=False)  # Номер попытки (1, 2, 3...)
    
    # Временные метрики
    time_spent_seconds = Column(Float, nullable=True)  # Время от начала задания до ответа
    answered_at = Column(DateTime, default=datetime.utcnow, index=True)
    
    # Метаданные запроса
    user_agent = Column(Text, nullable=True)
    ip_address = Column(String(45), nullable=True)
    
    # Связи
    user = relationship("User", back_populates="answers")
    
    def __repr__(self):
        return f"<TaskAnswer(user_id={self.user_id}, lesson={self.lesson_id}, task={self.task_id}, correct={self.is_correct})>"


class TaskTiming(Base):
    """Отслеживание времени начала работы над заданием"""
    __tablename__ = "task_timings"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    topic_slug = Column(String(50), nullable=False, index=True)  # bash, sql, python
    lesson_id = Column(Integer, nullable=False)
    task_id = Column(Integer, nullable=False)
    started_at = Column(DateTime, default=datetime.utcnow)
    
    def __repr__(self):
        return f"<TaskTiming(user_id={self.user_id}, topic={self.topic_slug}, lesson={self.lesson_id}, task={self.task_id})>"
