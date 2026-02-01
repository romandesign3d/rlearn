"""
Сервис для работы с пользователями
"""
import uuid
from datetime import datetime
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from backend.database.models import User, LessonProgress, TaskAnswer, TaskTiming


class UserService:
    """Сервис для управления пользователями и их прогрессом"""
    
    @staticmethod
    async def get_or_create_user(
        db: AsyncSession,
        session_id: str,
        user_agent: str = None,
        ip_address: str = None
    ) -> User:
        """Получить пользователя по session_id или создать нового"""
        # Проверяем существует ли пользователь
        result = await db.execute(
            select(User).where(User.session_id == session_id)
        )
        user = result.scalar_one_or_none()
        
        if user:
            # Обновляем время последнего визита
            user.last_seen = datetime.utcnow()
            if user_agent:
                user.user_agent = user_agent
            if ip_address:
                user.ip_address = ip_address
            await db.commit()
            return user
        
        # Создаём нового пользователя
        user = User(
            session_id=session_id,
            user_agent=user_agent,
            ip_address=ip_address
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
        return user
    
    @staticmethod
    def generate_session_id() -> str:
        """Генерация уникального ID сессии"""
        return str(uuid.uuid4())
    
    @staticmethod
    async def get_user_progress(db: AsyncSession, user_id: int, topic_slug: str = None) -> dict:
        """Получить прогресс пользователя (по всем темам или конкретной)"""
        # Строим запрос
        query = select(LessonProgress).where(LessonProgress.user_id == user_id)
        if topic_slug:
            query = query.where(LessonProgress.topic_slug == topic_slug)
        
        result = await db.execute(query)
        progress_records = result.scalars().all()
        
        # Формируем словарь прогресса, группируем по темам
        topics = {}
        
        for progress in progress_records:
            topic = progress.topic_slug
            if topic not in topics:
                topics[topic] = {
                    "current_lesson_id": 1,
                    "lessons": {}
                }
            
            topics[topic]["lessons"][progress.lesson_id] = {
                "lesson_id": progress.lesson_id,
                "completed": progress.completed,
                "current_task_id": progress.current_task_id,
                "task_attempts": {}
            }
            
            if not progress.completed:
                topics[topic]["current_lesson_id"] = max(
                    topics[topic]["current_lesson_id"],
                    progress.lesson_id
                )
        
        # Считаем попытки для каждого задания
        query = select(TaskAnswer).where(TaskAnswer.user_id == user_id)
        if topic_slug:
            query = query.where(TaskAnswer.topic_slug == topic_slug)
        
        result = await db.execute(query)
        answers = result.scalars().all()
        
        for answer in answers:
            topic = answer.topic_slug
            lesson_id = answer.lesson_id
            task_id = answer.task_id
            
            if topic not in topics:
                topics[topic] = {
                    "current_lesson_id": 1,
                    "lessons": {}
                }
            
            if lesson_id not in topics[topic]["lessons"]:
                topics[topic]["lessons"][lesson_id] = {
                    "lesson_id": lesson_id,
                    "completed": False,
                    "current_task_id": 1,
                    "task_attempts": {}
                }
            
            if task_id not in topics[topic]["lessons"][lesson_id]["task_attempts"]:
                topics[topic]["lessons"][lesson_id]["task_attempts"][task_id] = 0
            
            topics[topic]["lessons"][lesson_id]["task_attempts"][task_id] = max(
                topics[topic]["lessons"][lesson_id]["task_attempts"][task_id],
                answer.attempt_number
            )
        
        # Если запрос по конкретной теме, возвращаем только её
        if topic_slug and topic_slug in topics:
            return topics[topic_slug]
        
        return topics
    
    @staticmethod
    async def get_or_create_lesson_progress(
        db: AsyncSession,
        user_id: int,
        topic_slug: str,
        lesson_id: int,
        first_task_id: int = 0
    ) -> LessonProgress:
        """
        Получить или создать запись прогресса урока.
        При создании устанавливает current_task_id на ID первого задания урока
        """
        result = await db.execute(
            select(LessonProgress).where(
                and_(
                    LessonProgress.user_id == user_id,
                    LessonProgress.topic_slug == topic_slug,
                    LessonProgress.lesson_id == lesson_id
                )
            )
        )
        progress = result.scalar_one_or_none()
        
        if not progress:
            # Создаём новую запись с первым заданием
            progress = LessonProgress(
                user_id=user_id,
                topic_slug=topic_slug,
                lesson_id=lesson_id,
                current_task_id=first_task_id  # Используем реальный ID первого задания
            )
            db.add(progress)
            await db.commit()
            await db.refresh(progress)
        
        return progress
    
    @staticmethod
    async def complete_task(
        db: AsyncSession,
        user_id: int,
        topic_slug: str,
        lesson_id: int,
        task_id: int,
        total_tasks: int,
        next_task_id: int = None
    ) -> tuple[bool, bool]:
        """
        Отметить задание как выполненное.
        Возвращает (lesson_completed, next_lesson_unlocked)
        """
        # Получаем запись прогресса урока (должна уже существовать)
        result = await db.execute(
            select(LessonProgress).where(
                and_(
                    LessonProgress.user_id == user_id,
                    LessonProgress.topic_slug == topic_slug,
                    LessonProgress.lesson_id == lesson_id
                )
            )
        )
        progress = result.scalar_one_or_none()
        
        if not progress:
            # На всякий случай создаём, если не существует
            progress = LessonProgress(
                user_id=user_id,
                topic_slug=topic_slug,
                lesson_id=lesson_id,
                current_task_id=task_id
            )
            db.add(progress)
        
        # Проверяем, последнее ли это задание
        is_last_task = next_task_id is None  # Если нет следующего задания, значит это последнее
        
        if is_last_task:
            progress.completed = True
            progress.completed_at = datetime.utcnow()
            lesson_completed = True
            
            # Проверяем, нужно ли разблокировать следующий урок
            next_lesson_id = lesson_id + 1
            result = await db.execute(
                select(LessonProgress).where(
                    and_(
                        LessonProgress.user_id == user_id,
                        LessonProgress.topic_slug == topic_slug,
                        LessonProgress.lesson_id == next_lesson_id
                    )
                )
            )
            next_progress = result.scalar_one_or_none()
            next_lesson_unlocked = next_progress is None
        else:
            # Переходим к следующему заданию (используем реальный ID следующего задания)
            progress.current_task_id = next_task_id
            lesson_completed = False
            next_lesson_unlocked = False
        
        await db.commit()
        return lesson_completed, next_lesson_unlocked
    
    @staticmethod
    async def is_lesson_available(db: AsyncSession, user_id: int, topic_slug: str, lesson_id: int) -> bool:
        """Проверить доступен ли урок пользователю"""
        if lesson_id == 1:
            return True
        
        # Проверяем, пройден ли предыдущий урок
        prev_lesson_id = lesson_id - 1
        result = await db.execute(
            select(LessonProgress).where(
                and_(
                    LessonProgress.user_id == user_id,
                    LessonProgress.topic_slug == topic_slug,
                    LessonProgress.lesson_id == prev_lesson_id
                )
            )
        )
        prev_progress = result.scalar_one_or_none()
        
        return prev_progress is not None and prev_progress.completed
    
    @staticmethod
    async def save_answer(
        db: AsyncSession,
        user_id: int,
        topic_slug: str,
        lesson_id: int,
        task_id: int,
        command: str,
        is_correct: bool,
        attempt_number: int,
        time_spent_seconds: float = None,
        user_agent: str = None,
        ip_address: str = None
    ) -> TaskAnswer:
        """Сохранить ответ пользователя"""
        answer = TaskAnswer(
            user_id=user_id,
            topic_slug=topic_slug,
            lesson_id=lesson_id,
            task_id=task_id,
            command=command,
            is_correct=is_correct,
            attempt_number=attempt_number,
            time_spent_seconds=time_spent_seconds,
            user_agent=user_agent,
            ip_address=ip_address
        )
        db.add(answer)
        await db.commit()
        await db.refresh(answer)
        return answer
    
    @staticmethod
    async def start_task_timing(
        db: AsyncSession,
        user_id: int,
        topic_slug: str,
        lesson_id: int,
        task_id: int
    ) -> TaskTiming:
        """Начать отслеживание времени работы над заданием"""
        # Удаляем предыдущую запись времени для этого задания
        result = await db.execute(
            select(TaskTiming).where(
                and_(
                    TaskTiming.user_id == user_id,
                    TaskTiming.topic_slug == topic_slug,
                    TaskTiming.lesson_id == lesson_id,
                    TaskTiming.task_id == task_id
                )
            )
        )
        existing = result.scalar_one_or_none()
        if existing:
            await db.delete(existing)
        
        # Создаём новую запись
        timing = TaskTiming(
            user_id=user_id,
            topic_slug=topic_slug,
            lesson_id=lesson_id,
            task_id=task_id
        )
        db.add(timing)
        await db.commit()
        await db.refresh(timing)
        return timing
    
    @staticmethod
    async def get_task_time_spent(
        db: AsyncSession,
        user_id: int,
        topic_slug: str,
        lesson_id: int,
        task_id: int
    ) -> float:
        """Получить время, затраченное на задание (в секундах)"""
        result = await db.execute(
            select(TaskTiming).where(
                and_(
                    TaskTiming.user_id == user_id,
                    TaskTiming.topic_slug == topic_slug,
                    TaskTiming.lesson_id == lesson_id,
                    TaskTiming.task_id == task_id
                )
            )
        )
        timing = result.scalar_one_or_none()
        
        if timing:
            elapsed = (datetime.utcnow() - timing.started_at).total_seconds()
            # Удаляем запись после подсчёта
            await db.delete(timing)
            await db.commit()
            return elapsed
        
        return None
    
    @staticmethod
    async def reset_user_progress(db: AsyncSession, user_id: int):
        """Сбросить весь прогресс пользователя"""
        # Удаляем весь прогресс
        result = await db.execute(
            select(LessonProgress).where(LessonProgress.user_id == user_id)
        )
        progress_records = result.scalars().all()
        for progress in progress_records:
            await db.delete(progress)
        
        # Удаляем все записи времени
        result = await db.execute(
            select(TaskTiming).where(TaskTiming.user_id == user_id)
        )
        timings = result.scalars().all()
        for timing in timings:
            await db.delete(timing)
        
        await db.commit()
    
    @staticmethod
    async def reset_lesson_progress(db: AsyncSession, user_id: int, topic_slug: str, lesson_id: int):
        """Сбросить прогресс по конкретному уроку"""
        result = await db.execute(
            select(LessonProgress).where(
                and_(
                    LessonProgress.user_id == user_id,
                    LessonProgress.topic_slug == topic_slug,
                    LessonProgress.lesson_id == lesson_id
                )
            )
        )
        progress = result.scalar_one_or_none()
        if progress:
            await db.delete(progress)
        
        # Удаляем записи времени для этого урока
        result = await db.execute(
            select(TaskTiming).where(
                and_(
                    TaskTiming.user_id == user_id,
                    TaskTiming.topic_slug == topic_slug,
                    TaskTiming.lesson_id == lesson_id
                )
            )
        )
        timings = result.scalars().all()
        for timing in timings:
            await db.delete(timing)
        
        await db.commit()
    
    @staticmethod
    async def unlock_all_lessons(db: AsyncSession, user_id: int, topic_slug: str):
        """Разблокировать все уроки темы (создать записи прогресса для всех уроков)"""
        from backend.services.lesson_service import LessonService
        
        # Получаем все уроки темы
        lesson_service = LessonService()
        lessons = lesson_service.get_topic_lessons(topic_slug)
        if not lessons:
            return
        
        # Для каждого урока создаем запись прогресса, если её ещё нет
        for lesson in lessons:
            result = await db.execute(
                select(LessonProgress).where(
                    and_(
                        LessonProgress.user_id == user_id,
                        LessonProgress.topic_slug == topic_slug,
                        LessonProgress.lesson_id == lesson.id
                    )
                )
            )
            progress = result.scalar_one_or_none()
            
            # Создаём запись только если её ещё нет
            if not progress:
                progress = LessonProgress(
                    user_id=user_id,
                    topic_slug=topic_slug,
                    lesson_id=lesson.id,
                    current_task_id=1,
                    completed=False
                )
                db.add(progress)
        
        await db.commit()
