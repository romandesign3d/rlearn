from fastapi import APIRouter, HTTPException, Depends, Request, Response
from typing import List
from sqlalchemy.ext.asyncio import AsyncSession
from backend.models.lesson import Lesson, UserProgress, TopicInfo
from backend.models.request import CommandRequest, CommandResponse
from backend.services.lesson_service import LessonService
from backend.services.user_service import UserService
from backend.database import get_async_db, User

router = APIRouter()

# Инициализация сервисов
lesson_service = LessonService()

# Cookie settings
SESSION_COOKIE_NAME = "bash_learning_session"


async def get_current_user(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_async_db)
) -> User:
    """Получить или создать пользователя на основе cookie"""
    # Получаем session_id из cookie
    session_id = request.cookies.get(SESSION_COOKIE_NAME)
    
    # Если нет cookie, создаём новый session_id
    if not session_id:
        session_id = UserService.generate_session_id()
        response.set_cookie(
            key=SESSION_COOKIE_NAME,
            value=session_id,
            max_age=31536000,  # 1 год
            httponly=True,
            samesite="lax"
        )
    
    # Извлекаем метаданные из запроса
    user_agent = request.headers.get("user-agent")
    # Получаем IP (с учётом прокси)
    ip_address = request.headers.get("x-forwarded-for")
    if ip_address:
        ip_address = ip_address.split(",")[0].strip()
    else:
        ip_address = request.client.host if request.client else None
    
    # Получаем или создаём пользователя
    user = await UserService.get_or_create_user(
        db=db,
        session_id=session_id,
        user_agent=user_agent,
        ip_address=ip_address
    )
    
    return user


@router.get("/topics", response_model=List[TopicInfo])
async def get_topics():
    """Получить список всех тем"""
    return lesson_service.get_all_topics()


@router.get("/topics/{topic_slug}/lessons", response_model=List[Lesson])
async def get_topic_lessons(topic_slug: str):
    """Получить список уроков темы"""
    lessons = lesson_service.get_topic_lessons(topic_slug)
    if not lessons:
        raise HTTPException(status_code=404, detail="Topic not found or has no lessons")
    return lessons


@router.get("/topics/{topic_slug}/lessons/{lesson_id}", response_model=Lesson)
async def get_lesson(
    topic_slug: str,
    lesson_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_db)
):
    """Получить урок по ID"""
    lesson = lesson_service.get_lesson(lesson_id, topic_slug)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    
    # Проверяем доступность урока
    is_available = await UserService.is_lesson_available(db, user.id, topic_slug, lesson_id)
    if not is_available:
        raise HTTPException(status_code=403, detail="Lesson is locked")
    
    # Получаем или создаём запись прогресса для урока
    first_task_id = lesson.tasks[0].id if lesson.tasks else 0
    progress_data = await UserService.get_or_create_lesson_progress(
        db=db,
        user_id=user.id,
        topic_slug=topic_slug,
        lesson_id=lesson_id,
        first_task_id=first_task_id
    )
    
    # Начинаем отслеживание времени для текущего задания
    if lesson.tasks and progress_data:
        await UserService.start_task_timing(
            db=db,
            user_id=user.id,
            topic_slug=topic_slug,
            lesson_id=lesson_id,
            task_id=progress_data.current_task_id
        )
    
    return lesson


@router.get("/topics/{topic_slug}/progress")
async def get_topic_progress(
    topic_slug: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_db)
):
    """Получить прогресс пользователя по теме"""
    progress = await UserService.get_user_progress(db, user.id, topic_slug)
    return progress


@router.get("/progress")
async def get_progress(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_db)
):
    """Получить весь прогресс пользователя (все темы)"""
    progress = await UserService.get_user_progress(db, user.id)
    return progress


@router.post("/progress/reset")
async def reset_progress(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_db)
):
    """Сбросить весь прогресс пользователя"""
    await UserService.reset_user_progress(db, user.id)
    return {"message": "Progress reset successfully"}


@router.post("/topics/{topic_slug}/progress/reset/{lesson_id}")
async def reset_lesson_progress(
    topic_slug: str,
    lesson_id: int,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_db)
):
    """Сбросить прогресс по конкретному уроку"""
    await UserService.reset_lesson_progress(db, user.id, topic_slug, lesson_id)
    return {"message": f"Lesson {lesson_id} progress reset successfully"}


@router.post("/topics/{topic_slug}/unlock-all")
async def unlock_all_lessons(
    topic_slug: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_db)
):
    """Разблокировать все уроки темы"""
    await UserService.unlock_all_lessons(db, user.id, topic_slug)
    return {"message": f"All lessons for {topic_slug} unlocked successfully"}


@router.post("/topics/{topic_slug}/check-command", response_model=CommandResponse)
async def check_command(
    topic_slug: str,
    request: CommandRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_db)
):
    """Проверить правильность команды"""
    # Получаем задание
    task = lesson_service.get_task(request.lesson_id, request.task_id, topic_slug)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    # Проверяем доступность урока
    is_available = await UserService.is_lesson_available(db, user.id, topic_slug, request.lesson_id)
    if not is_available:
        raise HTTPException(status_code=403, detail="Lesson is locked")
    
    # Получаем время, затраченное на задание
    time_spent = await UserService.get_task_time_spent(
        db=db,
        user_id=user.id,
        topic_slug=topic_slug,
        lesson_id=request.lesson_id,
        task_id=request.task_id
    )
    
    # Нормализуем команды для сравнения (убираем лишние пробелы)
    user_command = " ".join(request.command.strip().split())
    
    # Получаем все возможные решения
    solutions = task.get_solutions()
    
    # Проверяем правильность по любому из вариантов
    is_correct = any(
        user_command == " ".join(solution.strip().split())
        for solution in solutions
    )
    
    # Получаем текущее количество попыток из прогресса
    progress = await UserService.get_user_progress(db, user.id, topic_slug)
    lesson_progress = progress.get("lessons", {}).get(request.lesson_id, {})
    task_attempts = lesson_progress.get("task_attempts", {})
    current_attempts = task_attempts.get(request.task_id, 0)
    
    if not is_correct:
        attempts = current_attempts + 1
    else:
        attempts = current_attempts + 1
    
    # Сохраняем ответ в БД
    await UserService.save_answer(
        db=db,
        user_id=user.id,
        topic_slug=topic_slug,
        lesson_id=request.lesson_id,
        task_id=request.task_id,
        command=request.command,
        is_correct=is_correct,
        attempt_number=attempts,
        time_spent_seconds=time_spent
    )
    
    # Показываем решение после 3 неудачных попыток
    show_solution = attempts >= 3 and not is_correct
    solution = solutions[0] if show_solution else None
    
    # Формируем вывод для терминала
    if is_correct:
        output = task.mock_output or f"$ {request.command}\n[Command executed successfully]"
    else:
        output = f"$ {request.command}\nIncorrect command. Try again!"
    
    # Отмечаем задание как выполненное, если ответ правильный
    lesson_completed = False
    next_lesson_unlocked = False
    alternative_solutions = None
    
    if is_correct:
        lesson = lesson_service.get_lesson(request.lesson_id, topic_slug)
        total_tasks = len(lesson.tasks) if lesson else 0
        
        # Находим индекс текущего задания
        current_task_index = next((i for i, t in enumerate(lesson.tasks) if t.id == request.task_id), -1)
        next_task_id = None
        
        # Определяем ID следующего задания
        if current_task_index >= 0 and current_task_index < len(lesson.tasks) - 1:
            next_task_id = lesson.tasks[current_task_index + 1].id
        
        lesson_completed, next_lesson_unlocked = await UserService.complete_task(
            db=db,
            user_id=user.id,
            topic_slug=topic_slug,
            lesson_id=request.lesson_id,
            task_id=request.task_id,
            total_tasks=total_tasks,
            next_task_id=next_task_id
        )
        
        # Начинаем отслеживание времени для следующего задания
        if not lesson_completed and next_task_id is not None:
            await UserService.start_task_timing(
                db=db,
                user_id=user.id,
                topic_slug=topic_slug,
                lesson_id=request.lesson_id,
                task_id=next_task_id
            )
        
        # Показываем альтернативные решения
        if len(solutions) > 1:
            alternative_solutions = [s for s in solutions if " ".join(s.strip().split()) != user_command]
    
    return CommandResponse(
        correct=is_correct,
        output=output,
        attempts=attempts,
        show_solution=show_solution,
        solution=solution,
        task_completed=is_correct,
        lesson_completed=lesson_completed,
        next_lesson_unlocked=next_lesson_unlocked,
        alternative_solutions=alternative_solutions if alternative_solutions else None
    )


@router.post("/reload-lessons")
async def reload_lessons():
    """Перезагрузить уроки из файлов (для разработки)"""
    lesson_service.reload_lessons()
    return {"message": "Lessons reloaded successfully"}
