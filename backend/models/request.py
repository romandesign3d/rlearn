from pydantic import BaseModel


class CommandRequest(BaseModel):
    """Запрос на проверку команды"""
    lesson_id: int
    task_id: int
    command: str


class CommandResponse(BaseModel):
    """Ответ на проверку команды"""
    correct: bool
    output: str
    attempts: int
    show_solution: bool = False
    solution: str | None = None
    task_completed: bool = False
    lesson_completed: bool = False
    next_lesson_unlocked: bool = False
