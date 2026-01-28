import os
import yaml
from typing import List, Optional, Dict
from pathlib import Path
from backend.models.lesson import Lesson, Task


class LessonService:
    """Сервис для работы с уроками"""
    
    def __init__(self, lessons_dir: str = "lessons"):
        self.lessons_dir = Path(lessons_dir)
        self._lessons_cache: Dict[int, Lesson] = {}
        self._load_all_lessons()
    
    def _load_all_lessons(self):
        """Загрузить все уроки из директории"""
        if not self.lessons_dir.exists():
            return
        
        for file_path in sorted(self.lessons_dir.glob("*.yaml")):
            try:
                with open(file_path, 'r', encoding='utf-8') as f:
                    lesson_data = yaml.safe_load(f)
                    lesson = Lesson(**lesson_data)
                    self._lessons_cache[lesson.id] = lesson
            except Exception as e:
                print(f"Error loading lesson from {file_path}: {e}")
    
    def get_all_lessons(self) -> List[Lesson]:
        """Получить все уроки, отсортированные по порядку"""
        return sorted(self._lessons_cache.values(), key=lambda x: x.order)
    
    def get_lesson(self, lesson_id: int) -> Optional[Lesson]:
        """Получить урок по ID"""
        return self._lessons_cache.get(lesson_id)
    
    def get_task(self, lesson_id: int, task_id: int) -> Optional[Task]:
        """Получить задание по ID урока и ID задания"""
        lesson = self.get_lesson(lesson_id)
        if not lesson:
            return None
        
        for task in lesson.tasks:
            if task.id == task_id:
                return task
        return None
    
    def reload_lessons(self):
        """Перезагрузить уроки из файлов"""
        self._lessons_cache.clear()
        self._load_all_lessons()
