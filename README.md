# Bash Learning App

Интерактивное приложение для обучения Bash с нуля.

## Особенности

- 🎯 Пошаговое обучение с последовательным прохождением тем
- 💻 Эмуляция терминала для практики команд
- 🌍 Поддержка локализации (Русский/English)
- 🎨 Современный тёмный интерфейс
- 📊 Отслеживание прогресса
- 💡 Система подсказок (показываются после неудачных попыток)
- ✅ Автоматическое раскрытие решения после 3 неудачных попыток

## Структура проекта

```
app/
├── backend/              # Backend на FastAPI
│   ├── api/             # API endpoints
│   ├── models/          # Pydantic модели
│   └── services/        # Бизнес-логика
├── lessons/             # YAML файлы с уроками
├── static/              # Статические файлы
│   ├── css/
│   └── js/
├── templates/           # HTML шаблоны
├── main.py              # Точка входа приложения
└── requirements.txt     # Зависимости Python
```

## Установка

1. Создайте и активируйте виртуальное окружение:

```bash
cd app
python3 -m venv venv
source venv/bin/activate  # На Windows: venv\Scripts\activate
```

2. Установите зависимости:

```bash
pip install -r requirements.txt
```

3. (Опционально) Создайте файл .env:

```bash
cp .env.example .env
```

## Запуск

### Вариант 1: Через Python

```bash
source venv/bin/activate
python main.py
```

### Вариант 2: Через uvicorn

```bash
source venv/bin/activate
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Вариант 3: Через скрипт запуска

```bash
chmod +x run.sh
./run.sh
```

Приложение будет доступно по адресу: http://localhost:8000

## Добавление новых уроков

Создайте новый YAML файл в директории `lessons/` со следующей структурой:

```yaml
id: 3
order: 3
title:
  ru: "Название урока"
  en: "Lesson title"

description:
  ru: "Описание урока"
  en: "Lesson description"

theory:
  - content:
      ru: |
        # Markdown текст теории
        Объяснение команды...
      en: |
        # Markdown theory text
        Command explanation...
    examples:
      - command: "command --flag"
        output: |
          Output example
        description:
          ru: "Описание примера"
          en: "Example description"

tasks:
  - id: 1
    description:
      ru: "Описание задания"
      en: "Task description"
    solution: "correct command"
    mock_output: |
      $ correct command
      [Expected output]
    hints:
      - ru: "Подсказка 1"
        en: "Hint 1"
      - ru: "Подсказка 2"
        en: "Hint 2"
```

После добавления файла перезапустите приложение или используйте endpoint `/api/reload-lessons` для перезагрузки уроков.

## API Endpoints

- `GET /` - Главная страница
- `GET /api/lessons` - Список всех уроков
- `GET /api/lessons/{lesson_id}` - Получить урок по ID
- `GET /api/progress` - Получить прогресс пользователя
- `POST /api/check-command` - Проверить команду
- `POST /api/progress/reset` - Сбросить прогресс
- `POST /api/reload-lessons` - Перезагрузить уроки из файлов

## Текущие уроки

1. **Команда ls** - Просмотр содержимого директории
   - Базовое использование
   - Флаг -a (показ скрытых файлов)
   - Флаг -h (человекочитаемые размеры)
   - Флаг -i (inode номера)

2. **Команда cd** - Навигация по файловой системе
   - Основы файловой системы Linux
   - Абсолютные и относительные пути
   - Специальные обозначения (., .., ~, -)

## Технологии

- **Backend**: FastAPI, Python 3.8+
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Data**: YAML для уроков, JSON для прогресса
- **Styling**: Custom CSS (Tokyo Night цветовая схема)

## Лицензия

Свободное использование для образовательных целей.
