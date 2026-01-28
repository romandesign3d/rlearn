from fastapi import APIRouter, HTTPException
from typing import List
from backend.models.lesson import Lesson, UserProgress
from backend.models.request import CommandRequest, CommandResponse
from backend.services.lesson_service import LessonService
from backend.services.progress_service import ProgressService

router = APIRouter()

# Инициализация сервисов
lesson_service = LessonService()
progress_service = ProgressService()


@router.get("/lessons", response_model=List[Lesson])
async def get_lessons():
    """Получить список всех уроков"""
    return lesson_service.get_all_lessons()


@router.get("/lessons/{lesson_id}", response_model=Lesson)
async def get_lesson(lesson_id: int):
    """Получить урок по ID"""
    lesson = lesson_service.get_lesson(lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    
    # Проверяем доступность урока
    if not progress_service.is_lesson_available(lesson_id):
        raise HTTPException(status_code=403, detail="Lesson is locked")
    
    return lesson


@router.get("/progress", response_model=UserProgress)
async def get_progress():
    """Получить прогресс пользователя"""
    return progress_service.get_progress()


@router.post("/progress/reset")
async def reset_progress():
    """Сбросить весь прогресс"""
    progress_service.reset_progress()
    return {"message": "Progress reset successfully"}


@router.post("/check-command", response_model=CommandResponse)
async def check_command(request: CommandRequest):
    """Проверить правильность команды"""
    # Получаем задание
    task = lesson_service.get_task(request.lesson_id, request.task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    # Проверяем доступность урока
    if not progress_service.is_lesson_available(request.lesson_id):
        raise HTTPException(status_code=403, detail="Lesson is locked")
    
    # Нормализуем команды для сравнения (убираем лишние пробелы)
    user_command = " ".join(request.command.strip().split())
    correct_command = " ".join(task.solution.strip().split())
    
    # Проверяем правильность
    is_correct = user_command == correct_command
    
    if not is_correct:
        # Увеличиваем счетчик попыток
        attempts = progress_service.increment_task_attempt(request.lesson_id, request.task_id)
    else:
        attempts = progress_service.get_task_attempts(request.lesson_id, request.task_id) + 1
    
    # Показываем решение после 3 неудачных попыток
    show_solution = attempts >= 3 and not is_correct
    solution = task.solution if show_solution else None
    
    # Формируем вывод для терминала
    if is_correct:
        output = task.mock_output or f"$ {request.command}\n[Command executed successfully]"
    else:
        output = f"$ {request.command}\nIncorrect command. Try again!"
    
    # Отмечаем задание как выполненное, если ответ правильный
    lesson_completed = False
    next_lesson_unlocked = False
    
    if is_correct:
        lesson = lesson_service.get_lesson(request.lesson_id)
        total_tasks = len(lesson.tasks) if lesson else 0
        lesson_completed, next_lesson_unlocked = progress_service.complete_task(
            request.lesson_id, 
            request.task_id, 
            total_tasks
        )
    
    return CommandResponse(
        correct=is_correct,
        output=output,
        attempts=attempts,
        show_solution=show_solution,
        solution=solution,
        task_completed=is_correct,
        lesson_completed=lesson_completed,
        next_lesson_unlocked=next_lesson_unlocked
    )


@router.post("/reload-lessons")
async def reload_lessons():
    """Перезагрузить уроки из файлов (для разработки)"""
    lesson_service.reload_lessons()
    return {"message": "Lessons reloaded successfully"}
