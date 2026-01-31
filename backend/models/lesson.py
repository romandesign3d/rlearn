from typing import List, Dict, Optional, Union
from pydantic import BaseModel, field_validator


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
    solution: Union[str, List[str]]  # Правильный ответ или список альтернативных ответов
    hints: Optional[List[LocalizedText]] = None
    mock_output: Optional[str] = None  # Псевдо-вывод для терминала
    
    @field_validator('solution')
    @classmethod
    def ensure_solution_list(cls, v):
        """Конвертирует solution в список для единообразной обработки"""
        if isinstance(v, str):
            return [v]
        return v
    
    def get_solutions(self) -> List[str]:
        """Возвращает список всех возможных решений"""
        if isinstance(self.solution, list):
            return self.solution
        return [self.solution]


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
