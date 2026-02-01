# Changelog: Многопользовательская система

## Версия 2.0 - Многопользовательская система с аналитикой

### 🎉 Новые возможности

#### 1. Многопользовательская система без регистрации
- ✅ Автоматическая идентификация пользователей через cookie
- ✅ Уникальный `session_id` (UUID) для каждого пользователя
- ✅ Прогресс сохраняется между сессиями
- ✅ Разные браузеры = разные пользователи

#### 2. База данных SQLite
- ✅ Автоматическое создание БД при первом запуске
- ✅ Таблицы: `users`, `lesson_progress`, `task_answers`, `task_timings`
- ✅ Асинхронная работа с БД через SQLAlchemy + aiosqlite

#### 3. Детальная статистика
Для каждого ответа сохраняется:
- ✅ Введённая команда
- ✅ Правильность ответа
- ✅ Номер попытки
- ✅ Время выполнения задания (в секундах)
- ✅ Дата и время ответа
- ✅ User-Agent (браузер, ОС)
- ✅ IP адрес пользователя

#### 4. Отслеживание времени
- ✅ Автоматический старт таймера при переходе к заданию
- ✅ Подсчёт времени до первого ответа
- ✅ Сохранение метрик для анализа сложности

### 📁 Новые файлы

```
app/
├── backend/
│   ├── database/
│   │   ├── __init__.py           # Экспорты
│   │   ├── database.py           # Управление подключением к БД
│   │   └── models.py             # SQLAlchemy модели
│   └── services/
│       └── user_service.py       # Сервис для работы с пользователями
├── data/
│   └── bash_learning.db          # База данных (создаётся автоматически)
└── scripts/
    └── migrate_to_multiuser.md   # Инструкция по миграции
```

### 🔄 Изменённые файлы

- **`requirements.txt`** - добавлены `sqlalchemy` и `aiosqlite`
- **`main.py`** - добавлен event handler для инициализации БД
- **`backend/api/routes.py`** - полностью переписан для работы с БД
  - Добавлен `get_current_user` dependency для идентификации
  - Все endpoints используют БД вместо JSON
  - Добавлено сохранение статистики ответов
- **`README.md`** - обновлён с описанием новых возможностей

### 📊 Применение собранных данных

Статистика позволяет:
1. **Анализировать сложность** - какие задания вызывают больше всего проблем
2. **Оптимизировать теорию** - где нужно добавить объяснения
3. **Улучшать подсказки** - на основе частых ошибок
4. **Понимать аудиторию** - география, устройства, время обучения
5. **A/B тестирование** - сравнивать разные подходы к обучению

### 🔐 Приватность

- Не собираются персональные данные
- Нет системы аутентификации/авторизации
- Session ID - случайный UUID без связи с пользователем
- IP и User-Agent используются только для статистики

### 🚀 Установка и запуск

```bash
# Установка зависимостей
cd app
pip install -r requirements.txt

# Запуск (БД создастся автоматически)
python main.py
```

### 📈 Примеры SQL запросов для анализа

```sql
-- Топ-10 самых сложных заданий (больше всего попыток)
SELECT lesson_id, task_id, AVG(attempt_number) as avg_attempts, COUNT(*) as total_answers
FROM task_answers
GROUP BY lesson_id, task_id
ORDER BY avg_attempts DESC
LIMIT 10;

-- Среднее время выполнения по заданиям
SELECT lesson_id, task_id, 
       AVG(time_spent_seconds) as avg_time,
       MIN(time_spent_seconds) as min_time,
       MAX(time_spent_seconds) as max_time
FROM task_answers
WHERE time_spent_seconds IS NOT NULL
GROUP BY lesson_id, task_id
ORDER BY lesson_id, task_id;

-- Статистика по пользователям
SELECT 
    COUNT(DISTINCT user_id) as total_users,
    COUNT(*) as total_answers,
    SUM(CASE WHEN is_correct THEN 1 ELSE 0 END) as correct_answers,
    ROUND(100.0 * SUM(CASE WHEN is_correct THEN 1 ELSE 0 END) / COUNT(*), 2) as success_rate
FROM task_answers;

-- Активность по часам
SELECT 
    strftime('%H', answered_at) as hour,
    COUNT(*) as answers_count
FROM task_answers
GROUP BY hour
ORDER BY hour;
```

### 🔧 Совместимость

- ✅ Обратная совместимость API (фронтенд не нужно менять)
- ✅ Все существующие endpoints работают так же
- ✅ Cookie устанавливается автоматически и прозрачно

### 📝 Миграция

См. `scripts/migrate_to_multiuser.md` для подробной инструкции.

### 🎯 Следующие шаги

Возможные улучшения:
- 📊 Admin панель для просмотра статистики
- 📈 Дашборд с графиками и метриками
- 🏆 Система достижений
- 👥 Таблица лидеров (опционально)
- 💾 Экспорт статистики в CSV/JSON
- 🔍 Фильтры и поиск по ответам
