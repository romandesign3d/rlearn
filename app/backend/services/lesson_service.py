import os
import yaml
from typing import List, Optional, Dict
from pathlib import Path
from backend.models.lesson import Lesson, Task, TopicInfo


class LessonService:
    """Сервис для работы с уроками и темами"""
    
    def __init__(self, lessons_dir: str = "lessons"):
        self.lessons_dir = Path(lessons_dir)
        self._lessons_cache: Dict[str, Dict[int, Lesson]] = {}  # {topic_slug: {lesson_id: Lesson}}
        self._topics: Dict[str, TopicInfo] = {}
        self._load_all_lessons()
    
    def _load_all_lessons(self):
        """Загрузить все уроки из всех тем"""
        if not self.lessons_dir.exists():
            return
        
        # Получаем все поддиректории (темы)
        for topic_dir in sorted(self.lessons_dir.iterdir()):
            if not topic_dir.is_dir():
                continue
            
            topic_slug = topic_dir.name
            self._lessons_cache[topic_slug] = {}
            
            # Загружаем уроки этой темы
            for file_path in sorted(topic_dir.glob("*.yaml")):
                try:
                    with open(file_path, 'r', encoding='utf-8') as f:
                        lesson_data = yaml.safe_load(f)
                        
                        # Если в YAML нет topic, добавляем из имени папки
                        if 'topic' not in lesson_data:
                            lesson_data['topic'] = topic_slug
                        
                        lesson = Lesson(**lesson_data)
                        self._lessons_cache[topic_slug][lesson.id] = lesson
                except Exception as e:
                    print(f"Error loading lesson from {file_path}: {e}")
            
            # Создаём информацию о теме
            if topic_slug in self._lessons_cache and self._lessons_cache[topic_slug]:
                self._update_topic_info(topic_slug)
    
    def _update_topic_info(self, topic_slug: str):
        """Обновить информацию о теме"""
        lesson_count = len(self._lessons_cache.get(topic_slug, {}))
        
        # Название темы (можно расширить, читая из файла topics.yaml)
        topic_names = {
            'bash': 'Bash',
            'sql': 'SQL (PostgreSQL)',
            'python': 'Python',
        }
        
        topic_descriptions = {
            'bash': 'Изучение командной строки Linux/Unix',
            'sql': 'Основы SQL и работа с PostgreSQL',
            'python': 'Программирование на Python',
        }
        
        topic_orders = {
            'bash': 1,
            'sql': 2,
            'python': 3,
        }
        
        self._topics[topic_slug] = TopicInfo(
            slug=topic_slug,
            name=topic_names.get(topic_slug, topic_slug.capitalize()),
            description=topic_descriptions.get(topic_slug),
            order=topic_orders.get(topic_slug, 999),
            lesson_count=lesson_count
        )
    
    def get_all_topics(self) -> List[TopicInfo]:
        """Получить список всех тем"""
        return sorted(self._topics.values(), key=lambda x: x.order)
    
    def get_topic_lessons(self, topic_slug: str) -> List[Lesson]:
        """Получить все уроки темы, отсортированные по порядку"""
        lessons = self._lessons_cache.get(topic_slug, {})
        return sorted(lessons.values(), key=lambda x: x.order)
    
    def get_all_lessons(self, topic_slug: str = None) -> List[Lesson]:
        """Получить все уроки (всех тем или конкретной темы)"""
        if topic_slug:
            return self.get_topic_lessons(topic_slug)
        
        # Все уроки всех тем
        all_lessons = []
        for lessons in self._lessons_cache.values():
            all_lessons.extend(lessons.values())
        return sorted(all_lessons, key=lambda x: (x.topic, x.order))
    
    def get_lesson(self, lesson_id: int, topic_slug: str = None) -> Optional[Lesson]:
        """Получить урок по ID (и опционально теме)"""
        if topic_slug:
            return self._lessons_cache.get(topic_slug, {}).get(lesson_id)
        
        # Поиск по всем темам
        for lessons in self._lessons_cache.values():
            if lesson_id in lessons:
                return lessons[lesson_id]
        return None
    
    def get_task(self, lesson_id: int, task_id: int, topic_slug: str = None) -> Optional[Task]:
        """Получить задание по ID урока и ID задания"""
        lesson = self.get_lesson(lesson_id, topic_slug)
        if not lesson:
            return None
        
        for task in lesson.tasks:
            if task.id == task_id:
                return task
        return None
    
    def reload_lessons(self):
        """Перезагрузить уроки из файлов"""
        self._lessons_cache.clear()
        self._topics.clear()
        self._load_all_lessons()
