# Миграция на многопользовательскую систему

## Что изменилось

- Прогресс теперь хранится в БД SQLite вместо JSON файлов
- Каждый пользователь идентифицируется по cookie
- Сохраняется детальная статистика всех ответов

## Шаги миграции

### 1. Установка новых зависимостей

```bash
cd app
source venv/bin/activate  # или venv\Scripts\activate на Windows
pip install -r requirements.txt
```

Новые зависимости:
- `sqlalchemy==2.0.25` - ORM для работы с БД
- `aiosqlite==0.19.0` - асинхронный драйвер SQLite

### 2. Запуск приложения

При первом запуске база данных создастся автоматически:

```bash
python main.py
```

Вы увидите сообщение:
```
✓ Database initialized at /path/to/app/data/bash_learning.db
✓ Application started
```

### 3. Структура БД

База данных находится в `app/data/bash_learning.db` и содержит таблицы:
- `users` - пользователи
- `lesson_progress` - прогресс по урокам
- `task_answers` - все ответы с метриками
- `task_timings` - отслеживание времени

### 4. Просмотр БД (опционально)

Для просмотра данных используйте любой SQLite клиент:

```bash
# SQLite CLI
sqlite3 data/bash_learning.db

# Примеры запросов
SELECT * FROM users LIMIT 10;
SELECT * FROM task_answers WHERE is_correct = 1;
SELECT lesson_id, task_id, AVG(time_spent_seconds) as avg_time 
FROM task_answers 
WHERE time_spent_seconds IS NOT NULL 
GROUP BY lesson_id, task_id;
```

Или GUI инструменты:
- DB Browser for SQLite (https://sqlitebrowser.org/)
- DBeaver (https://dbeaver.io/)

## Откат на старую версию (если нужно)

Если что-то пошло не так, можно вернуться к старой версии:

```bash
# Восстановить старый routes.py
cp backend/api/routes.py.backup backend/api/routes.py

# Восстановить progress_service
mv backend/services/progress_service.py.old backend/services/progress_service.py

# Удалить импорты БД из main.py
# (убрать строки с init_db и on_event)
```

## API изменения

Endpoints остались теми же, но теперь:
- Используют cookie для идентификации пользователя
- Сохраняют статистику в БД
- Отслеживают время выполнения заданий

Никаких изменений на фронтенде не требуется!
