# 🚀 Быстрый старт: Многопользовательская система

## ✅ Что сделано

Добавлена **многопользовательская система** с детальной аналитикой:

- 👥 Автоматическая идентификация пользователей (без регистрации)
- 🗄️ База данных SQLite для хранения прогресса
- 📊 Сохранение всех ответов с метриками (время, попытки, IP, User-Agent)
- ⏱️ Отслеживание времени выполнения заданий
- 📈 Готовность к анализу и улучшению контента

## 🏃 Запуск

### 1. Установите новые зависимости

```bash
cd /Users/roman/Code/Study/Bash/app
source venv/bin/activate
pip install -r requirements.txt
```

### 2. Запустите приложение

```bash
python main.py
```

При первом запуске вы увидите:
```
✓ Database initialized at /Users/roman/Code/Study/Bash/app/data/bash_learning.db
✓ Application started
INFO:     Uvicorn running on http://0.0.0.0:8000
```

### 3. Откройте браузер

http://localhost:8000

Всё работает как раньше, но теперь:
- Каждый пользователь получает уникальный ID (cookie)
- Прогресс сохраняется в БД
- Все ответы записываются для анализа

## 📊 Просмотр статистики

```bash
# Откройте БД
sqlite3 data/bash_learning.db

# Посмотрите пользователей
SELECT id, session_id, created_at, last_seen FROM users;

# Посмотрите ответы
SELECT * FROM task_answers ORDER BY answered_at DESC LIMIT 10;

# Статистика по правильности
SELECT 
    lesson_id, 
    task_id,
    COUNT(*) as total,
    SUM(CASE WHEN is_correct THEN 1 ELSE 0 END) as correct,
    ROUND(100.0 * SUM(CASE WHEN is_correct THEN 1 ELSE 0 END) / COUNT(*), 1) as success_rate
FROM task_answers
GROUP BY lesson_id, task_id;
```

## 📁 Новая структура

```
app/
├── backend/
│   ├── database/          # ← НОВОЕ: SQLAlchemy модели и БД
│   │   ├── __init__.py
│   │   ├── database.py
│   │   └── models.py
│   └── services/
│       └── user_service.py  # ← НОВОЕ: Сервис пользователей
├── data/                    # ← НОВОЕ: Директория с БД
│   └── bash_learning.db     # ← НОВОЕ: SQLite база данных
```

## 🔍 Что отслеживается

Для каждого ответа сохраняется:
- ✅ Команда (что ввёл пользователь)
- ✅ Правильность (верно/неверно)
- ✅ Номер попытки (1, 2, 3...)
- ⏱️ Время выполнения (секунды)
- 📅 Дата и время
- 🌐 User-Agent (браузер, ОС)
- 🔗 IP адрес

## 📚 Документация

- **`README.md`** - основная документация
- **`CHANGELOG_MULTIUSER.md`** - полное описание изменений
- **`scripts/migrate_to_multiuser.md`** - инструкция по миграции

## ❓ Проблемы?

Если что-то не работает:

1. Проверьте установку зависимостей:
   ```bash
   pip list | grep -E "(sqlalchemy|aiosqlite)"
   ```

2. Проверьте создание БД:
   ```bash
   ls -lh data/bash_learning.db
   ```

3. Посмотрите логи при запуске - должно быть:
   ```
   ✓ Database initialized at ...
   ✓ Application started
   ```

4. Откат на старую версию (если нужно):
   ```bash
   cp backend/api/routes.py.backup backend/api/routes.py
   mv backend/services/progress_service.py.old backend/services/progress_service.py
   ```

## 🎯 Применение

Собранная статистика позволит:
- Выявить самые сложные задания
- Оптимизировать теорию и подсказки
- Понять, сколько времени нужно на каждый урок
- Улучшить пользовательский опыт на основе данных

## ✨ Следующие шаги

Возможные улучшения:
- Admin панель для просмотра статистики
- Графики и дашборды
- Экспорт данных в CSV
- A/B тестирование вариантов теории

Вся инфраструктура готова — данные собираются автоматически! 🎉
