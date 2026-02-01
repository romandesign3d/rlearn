# 🎓 Interactive Learning Platform

Интерактивное приложение для изучения Bash, SQL (PostgreSQL) и Python с нуля с поддержкой многопользовательской системы и детальной аналитикой.

## ✨ Основные возможности

- 🎯 **Пошаговое обучение** с последовательным прохождением уроков
- 📚 **3 направления обучения**: Bash (46 уроков), SQL/PostgreSQL (75 уроков), Python (75 уроков)
- 💻 **Эмуляция терминала** для практики команд
- 🌍 **Локализация** (Русский/English)
- 👥 **Многопользовательская система** без регистрации (идентификация по cookie)
- 📈 **Детальная аналитика** - время выполнения, количество попыток, статистика ответов
- 🗄️ **SQLite база данных** для хранения прогресса и метрик
- 💡 **Система подсказок** после неудачных попыток
- 🎨 **Современный UI** (Tokyo Night цветовая схема)

## 🚀 Быстрый старт

### Docker (рекомендуется)

```bash
# Режим разработки с hot reload
./start.sh -d

# Приложение доступно на http://localhost:8000
```

### Локальный запуск

```bash
cd app
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python main.py
```

## 📚 Документация

- **[DOCKER_DEPLOYMENT.md](DOCKER_DEPLOYMENT.md)** - Полное руководство по Docker развёртыванию
- **[app/README.md](app/README.md)** - Документация приложения
- **[CHANGELOG_MULTIUSER.md](CHANGELOG_MULTIUSER.md)** - История изменений
- **[QUICK_START.md](QUICK_START.md)** - Быстрый старт для многопользовательской системы

## 🐳 Docker развёртывание

### Режимы работы

#### 1. Development (локально)
```bash
./start.sh -d
# → http://localhost:8000
```

#### 2. Получение SSL сертификата
```bash
./start.sh -c your-domain.com admin@your-domain.com
```

#### 3. Production (на сервере)
```bash
# После настройки сертификата
./start.sh
# → https://your-domain.com
```

### Управление

```bash
./start.sh -s       # Остановить
./start.sh -r       # Перезапустить
./start.sh -l       # Логи
./start.sh -h       # Справка
```

## 📁 Структура проекта

```
bash-learning/
├── app/                        # Код приложения
│   ├── backend/               # Backend (FastAPI)
│   │   ├── api/              # API endpoints
│   │   ├── database/         # SQLAlchemy модели
│   │   ├── models/           # Pydantic модели
│   │   └── services/         # Бизнес-логика
│   ├── lessons/              # YAML файлы с уроками
│   ├── static/               # Статические файлы (CSS, JS)
│   ├── templates/            # HTML шаблоны
│   ├── data/                 # База данных
│   └── main.py               # Точка входа
│
├── nginx/                     # Конфигурации Nginx
│   ├── nginx.conf            # Production (HTTPS)
│   └── certbot.conf          # Certbot (HTTP)
│
├── certbot/                   # SSL сертификаты
│   ├── conf/                 # Let's Encrypt конфигурация
│   └── www/                  # Webroot для challenge
│
├── Dockerfile                 # Docker образ приложения
├── docker-compose.yml         # Оркестрация
├── start.sh                   # Скрипт управления
└── .dockerignore             # Исключения для Docker
```

## 🛠️ Технологии

### Backend
- **FastAPI** - современный Python веб-фреймворк
- **SQLAlchemy** - ORM для работы с БД
- **SQLite** - легковесная БД
- **Pydantic** - валидация данных
- **aiosqlite** - асинхронная работа с SQLite

### Frontend
- **Vanilla JavaScript** - без фреймворков
- **HTML5 + CSS3** - современный UI
- **Fetch API** - асинхронные запросы

### DevOps
- **Docker** - контейнеризация
- **Docker Compose** - оркестрация
- **Nginx** - reverse proxy и статика
- **Certbot** - SSL сертификаты от Let's Encrypt

## 📊 Многопользовательская система

### Идентификация
- Автоматическая идентификация через cookie (UUID)
- Без регистрации и паролей
- Прогресс сохраняется между сессиями
- Разные браузеры = разные пользователи

### Сохраняемая статистика
Для каждого ответа:
- ✅ Введённая команда
- ✅ Правильность ответа
- ✅ Номер попытки (1, 2, 3...)
- ⏱️ Время выполнения задания (секунды)
- 📅 Дата и время
- 🌐 User-Agent (браузер, ОС)
- 🔗 IP адрес

### Применение данных
- Анализ сложности заданий
- Оптимизация теории
- Улучшение подсказок
- A/B тестирование

## 🎓 Курсы

### Bash (46 уроков)
- Базовые команды (ls, cd, mkdir, touch, cat, cp, mv, rm)
- Поиск и фильтрация (grep, find, wildcards)
- Перенаправление и pipes
- Права доступа (chmod, chown)
- Процессы и переменные окружения
- Текстовые утилиты (sed, awk, cut, tr)
- Архивы (tar, gzip, zip)
- Написание скриптов
- Циклы, условия, функции
- Регулярные выражения и массивы

### SQL / PostgreSQL (75 уроков)
- SELECT, WHERE, ORDER BY, LIMIT
- Операторы и функции
- Агрегатные функции и GROUP BY
- Подзапросы (correlated, EXISTS, NOT EXISTS)
- JOIN (INNER, LEFT, RIGHT, FULL, self-join)
- UNION, EXCEPT, INTERSECT
- CTE (Common Table Expressions)
- Window Functions (ROW_NUMBER, RANK, LAG, LEAD)
- Views и Materialized Views
- Индексы (B-tree, GIN, GIST, BRIN)
- Full-Text Search
- PL/pgSQL (переменные, условия, циклы, функции)
- Транзакции и isolation levels
- JSON/JSONB и партиционирование

### Python (75 уроков)
- Основы Python (типы данных, операторы, строки)
- Управляющие конструкции (if, while, for)
- Структуры данных (list, tuple, set, dict)
- Функции (args, kwargs, scope, closures)
- Comprehensions
- Файлы и исключения
- Модули и стандартная библиотека
- ООП (классы, наследование, dataclass)
- Type hints
- CSV и Excel обработка
- NumPy (массивы, векторизация, broadcasting)
- Pandas (DataFrame, фильтрация, группировка, merge/join)
- Работа с базами данных (DB-API, ODBC)
- End-to-end data pipelines

## 🔧 Разработка

### Добавление нового урока

Создайте YAML файл в `app/lessons/`:

```yaml
id: 11
order: 11
title:
  ru: "Название урока"
  en: "Lesson title"

description:
  ru: "Описание"
  en: "Description"

theory:
  - content:
      ru: "Теория..."
      en: "Theory..."
    examples:
      - command: "example command"
        output: "output"

tasks:
  - id: 1
    description:
      ru: "Задание"
      en: "Task"
    solution:
      - "correct command"
      - "alternative command"
    hints:
      - ru: "Подсказка"
        en: "Hint"
```

### Hot reload

В dev режиме (`./start.sh -d`) изменения применяются автоматически:
- Python код перезагружается uvicorn
- Frontend обновляется при refresh
- YAML уроки загружаются динамически

## 📈 Мониторинг

### Просмотр БД

```bash
sqlite3 app/data/bash_learning.db

# Статистика пользователей
SELECT COUNT(*) FROM users;

# Топ сложных заданий
SELECT lesson_id, task_id, AVG(attempt_number) as avg_attempts
FROM task_answers
GROUP BY lesson_id, task_id
ORDER BY avg_attempts DESC
LIMIT 10;

# Среднее время выполнения
SELECT lesson_id, task_id, AVG(time_spent_seconds) as avg_time
FROM task_answers
WHERE time_spent_seconds IS NOT NULL
GROUP BY lesson_id, task_id;
```

## 🤝 Contributing

1. Fork репозиторий
2. Создайте feature branch (`git checkout -b feature/amazing-lesson`)
3. Commit изменения (`git commit -m 'Add amazing lesson'`)
4. Push в branch (`git push origin feature/amazing-lesson`)
5. Создайте Pull Request

## 📄 Лицензия

Свободное использование для образовательных целей.

## 🙏 Благодарности

- [FastAPI](https://fastapi.tiangolo.com/) - за отличный фреймворк
- [Let's Encrypt](https://letsencrypt.org/) - за бесплатные SSL сертификаты
- [Tokyo Night](https://github.com/enkia/tokyo-night-vscode-theme) - за цветовую схему

---

**Made with ❤️ for learning Bash**
