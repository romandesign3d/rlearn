import json
from pathlib import Path
from typing import Optional
from backend.models.lesson import UserProgress, LessonProgress


class ProgressService:
    """Сервис для работы с прогрессом пользователя"""
    
    def __init__(self, progress_file: str = "user_progress.json"):
        self.progress_file = Path(progress_file)
        self.user_progress = self._load_progress()
    
    def _load_progress(self) -> UserProgress:
        """Загрузить прогресс из файла"""
        if self.progress_file.exists():
            try:
                with open(self.progress_file, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                    return UserProgress(**data)
            except Exception as e:
                print(f"Error loading progress: {e}")
        
        return UserProgress()
    
    def _save_progress(self):
        """Сохранить прогресс в файл"""
        with open(self.progress_file, 'w', encoding='utf-8') as f:
            json.dump(self.user_progress.model_dump(), f, indent=2, ensure_ascii=False)
    
    def get_progress(self) -> UserProgress:
        """Получить прогресс пользователя"""
        return self.user_progress
    
    def get_lesson_progress(self, lesson_id: int) -> LessonProgress:
        """Получить прогресс по конкретному уроку"""
        if lesson_id not in self.user_progress.lessons:
            self.user_progress.lessons[lesson_id] = LessonProgress(lesson_id=lesson_id)
            self._save_progress()
        return self.user_progress.lessons[lesson_id]
    
    def is_lesson_available(self, lesson_id: int) -> bool:
        """Проверить, доступен ли урок для изучения"""
        if lesson_id == 1:
            return True
        
        # Проверяем, пройден ли предыдущий урок
        prev_lesson_id = lesson_id - 1
        if prev_lesson_id in self.user_progress.lessons:
            return self.user_progress.lessons[prev_lesson_id].completed
        return False
    
    def increment_task_attempt(self, lesson_id: int, task_id: int) -> int:
        """Увеличить счетчик попыток для задания"""
        lesson_progress = self.get_lesson_progress(lesson_id)
        
        if task_id not in lesson_progress.task_attempts:
            lesson_progress.task_attempts[task_id] = 0
        
        lesson_progress.task_attempts[task_id] += 1
        self._save_progress()
        
        return lesson_progress.task_attempts[task_id]
    
    def get_task_attempts(self, lesson_id: int, task_id: int) -> int:
        """Получить количество попыток для задания"""
        lesson_progress = self.get_lesson_progress(lesson_id)
        return lesson_progress.task_attempts.get(task_id, 0)
    
    def complete_task(self, lesson_id: int, task_id: int, total_tasks: int) -> tuple[bool, bool]:
        """
        Отметить задание как выполненное
        Returns: (lesson_completed, next_lesson_unlocked)
        """
        lesson_progress = self.get_lesson_progress(lesson_id)
        
        # Переход к следующему заданию
        if task_id == total_tasks:
            # Это было последнее задание - урок пройден
            lesson_progress.completed = True
            lesson_progress.current_task_id = total_tasks
            
            # Разблокировать следующий урок
            next_lesson_id = lesson_id + 1
            if self.user_progress.current_lesson_id < next_lesson_id:
                self.user_progress.current_lesson_id = next_lesson_id
            
            self._save_progress()
            return True, True
        else:
            # Переход к следующему заданию
            lesson_progress.current_task_id = task_id + 1
            self._save_progress()
            return False, False
    
    def reset_progress(self):
        """Сбросить весь прогресс"""
        self.user_progress = UserProgress()
        self._save_progress()
