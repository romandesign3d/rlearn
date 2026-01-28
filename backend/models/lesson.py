from typing import List, Dict, Optional
from pydantic import BaseModel


class LocalizedText(BaseModel):
    """Текст с поддержкой локализации"""
    ru: str
    en: str


class Example(BaseModel):
    """Пример команды с выводом"""
    command: str
    output: str
    description: Optional[LocalizedText] = None


class TheoryBlock(BaseModel):
    """Блок теории"""
    content: LocalizedText
    examples: Optional[List[Example]] = None


class Task(BaseModel):
    """Задание для пользователя"""
    id: int
    description: LocalizedText
    solution: str  # Правильный ответ (скрыт от пользователя)
    hints: Optional[List[LocalizedText]] = None
    mock_output: Optional[str] = None  # Псевдо-вывод для терминала


class Lesson(BaseModel):
    """Урок/тема по Bash"""
    id: int
    order: int  # Порядковый номер урока
    title: LocalizedText
    description: LocalizedText
    theory: List[TheoryBlock]
    tasks: List[Task]
    
    
class LessonProgress(BaseModel):
    """Прогресс по уроку"""
    lesson_id: int
    completed: bool = False
    current_task_id: int = 1
    task_attempts: Dict[int, int] = {}  # task_id -> количество попыток
    
    
class UserProgress(BaseModel):
    """Общий прогресс пользователя"""
    current_lesson_id: int = 1
    lessons: Dict[int, LessonProgress] = {}  # lesson_id -> LessonProgress
