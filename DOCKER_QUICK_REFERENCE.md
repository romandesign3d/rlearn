# 🚀 Docker Quick Reference

Краткая шпаргалка по командам для работы с Bash Learning App.

## 📝 Основные команды

### Через start.sh

```bash
./start.sh -d              # Development режим
./start.sh -c domain.com   # Получить SSL сертификат
./start.sh                 # Production запуск
./start.sh -s              # Остановить
./start.sh -r              # Перезапустить
./start.sh -l              # Логи
./start.sh -h              # Справка
```

### Через Makefile

```bash
make help                  # Показать все команды
make dev                   # Development режим
make prod                  # Production запуск
make cert DOMAIN=example.com EMAIL=admin@example.com
make stop                  # Остановить
make restart               # Перезапустить
make logs                  # Логи
make status                # Статус контейнеров
make shell                 # Shell в контейнере
make backup-db             # Backup БД
```

### Прямые Docker команды

```bash
# Запуск
docker-compose --profile dev up -d
docker-compose --profile prod up -d

# Остановка
docker-compose --profile dev down
docker-compose --profile prod down

# Логи
docker-compose logs -f
docker-compose logs -f app
docker-compose logs -f nginx

# Статус
docker-compose ps
docker ps

# Shell
docker exec -it bash_learning_app sh
docker exec -it bash_learning_app_prod sh
docker exec -it bash_learning_nginx sh

# Перезапуск
docker-compose restart
docker restart bash_learning_app
```

## 🔧 Workflow для разработки

### Первый запуск

```bash
# 1. Клонируйте репозиторий
git clone YOUR_REPO
cd bash-learning

# 2. Запустите dev режим
./start.sh -d
# или
make dev

# 3. Откройте браузер
# http://localhost:8000
```

### Разработка с hot reload

```bash
# Запустите dev режим
./start.sh -d

# Редактируйте код в app/
# Изменения применятся автоматически

# Смотрите логи
./start.sh -l
# или
make logs
```

### Остановка и очистка

```bash
# Остановить
./start.sh -s

# Полная очистка (включая volumes)
make clean

# Удалить БД
make clean-db
```

## 🌐 Deployment на production

### Шаг 1: Подготовка

```bash
# На сервере
git clone YOUR_REPO
cd bash-learning

# Проверьте, что домен указывает на сервер
dig +short your-domain.com
```

### Шаг 2: Получение SSL

```bash
# Способ 1: через start.sh
./start.sh -c your-domain.com admin@your-domain.com

# Способ 2: через Makefile
make cert DOMAIN=your-domain.com EMAIL=admin@your-domain.com
```

### Шаг 3: Настройка nginx

```bash
# Откройте конфиг
nano nginx/nginx.conf

# Замените DOMAIN на your-domain.com в двух местах:
ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;
```

### Шаг 4: Запуск production

```bash
# Способ 1
./start.sh

# Способ 2
make prod
```

## 🔍 Мониторинг и отладка

### Логи

```bash
# Все логи
./start.sh -l

# Только приложение
make logs-app
docker-compose --profile prod logs -f app_prod

# Только nginx
make logs-nginx
docker-compose --profile prod logs -f nginx

# Последние 100 строк
docker-compose logs --tail=100

# С временными метками
docker-compose logs -t
```

### Статус

```bash
# Статус контейнеров
make status
docker-compose ps

# Использование ресурсов
docker stats

# Процессы внутри контейнера
docker top bash_learning_app_prod
```

### Отладка

```bash
# Войти в контейнер
make shell
docker exec -it bash_learning_app_prod sh

# Проверить файлы
ls -la /app
cat /app/data/bash_learning.db

# Проверить процессы
ps aux

# Проверить сеть
docker network ls
docker network inspect bash_learning_bash_learning_network

# Проверить volumes
docker volume ls
```

## 🗄️ Работа с базой данных

### Backup

```bash
# Через Makefile
make backup-db

# Вручную
cp app/data/bash_learning.db app/data/backup_$(date +%Y%m%d_%H%M%S).db

# Из контейнера
docker exec bash_learning_app_prod sqlite3 /app/data/bash_learning.db ".backup '/app/data/backup.db'"
```

### Просмотр данных

```bash
# Войти в sqlite
sqlite3 app/data/bash_learning.db

# Или через Docker
docker exec -it bash_learning_app_prod sqlite3 /app/data/bash_learning.db

# Примеры запросов
SELECT * FROM users;
SELECT * FROM task_answers ORDER BY answered_at DESC LIMIT 10;
SELECT COUNT(*) FROM users;
```

### Восстановление

```bash
# Остановить приложение
./start.sh -s

# Восстановить из backup
cp app/data/backup_TIMESTAMP.db app/data/bash_learning.db

# Запустить
./start.sh -r
```

## 🔐 SSL сертификаты

### Проверка

```bash
# Информация о сертификатах
make check-ssl
docker-compose --profile prod exec certbot certbot certificates

# Проверка SSL на сайте
curl -vI https://your-domain.com

# Online тест
# https://www.ssllabs.com/ssltest/
```

### Обновление

```bash
# Автоматическое обновление (уже настроено)
# Certbot обновляет сертификаты каждые 12 часов

# Ручное обновление
make renew-ssl
docker-compose --profile prod run --rm certbot renew
docker-compose --profile prod restart nginx
```

### Получение нового сертификата

```bash
# Удалить старый (осторожно!)
rm -rf certbot/conf/live/old-domain.com
rm -rf certbot/conf/archive/old-domain.com
rm -rf certbot/conf/renewal/old-domain.com.conf

# Получить новый
./start.sh -c new-domain.com admin@new-domain.com
```

## 🔄 Обновление приложения

### Получение обновлений

```bash
# Остановить
./start.sh -s

# Получить обновления
git pull

# Пересобрать образы (если изменились зависимости)
make build

# Запустить
./start.sh -r
```

### Без остановки (zero-downtime)

```bash
# Пересобрать
docker-compose build app_prod

# Плавный перезапуск
docker-compose --profile prod up -d --no-deps --build app_prod
```

## ⚠️ Troubleshooting

### Порты заняты

```bash
# Проверить, что использует порт
sudo lsof -i :80
sudo lsof -i :443
sudo lsof -i :8000

# Остановить процесс
sudo kill -9 PID
```

### Контейнеры не запускаются

```bash
# Проверить логи
docker-compose logs

# Проверить конфигурацию
docker-compose config

# Пересобрать без кеша
docker-compose build --no-cache

# Полная очистка и перезапуск
make clean
./start.sh -d
```

### Сертификат не получается

```bash
# Проверить DNS
dig +short your-domain.com

# Проверить доступность порта 80
curl -I http://your-domain.com/.well-known/acme-challenge/test

# Проверить логи certbot
docker-compose --profile certbot logs certbot

# Проверить nginx конфиг
docker run --rm -v $(pwd)/nginx/certbot.conf:/etc/nginx/nginx.conf:ro nginx:alpine nginx -t -c /etc/nginx/nginx.conf
```

### База данных повреждена

```bash
# Проверить целостность
sqlite3 app/data/bash_learning.db "PRAGMA integrity_check;"

# Восстановить из backup
./start.sh -s
cp app/data/backup_LATEST.db app/data/bash_learning.db
./start.sh -r
```

### Hot reload не работает

```bash
# Проверить монтирование
docker exec bash_learning_app ls -la /app

# Проверить uvicorn
docker-compose --profile dev logs -f app | grep -i reload

# Перезапустить
./start.sh -r -d
```

## 📊 Полезные команды

### Очистка Docker

```bash
# Удалить неиспользуемые образы
docker image prune -a

# Удалить неиспользуемые volumes
docker volume prune

# Удалить всё неиспользуемое
docker system prune -a --volumes
```

### Мониторинг производительности

```bash
# CPU и Memory
docker stats

# Детальная информация
docker inspect bash_learning_app_prod

# Дисковое пространство
docker system df
```

### Сеть

```bash
# Список сетей
docker network ls

# Инспекция сети
docker network inspect bash_learning_bash_learning_network

# IP адреса контейнеров
docker inspect -f '{{range.NetworkSettings.Networks}}{{.IPAddress}}{{end}}' bash_learning_app_prod
```

## 🎯 Быстрые команды

```bash
# Development
./start.sh -d && ./start.sh -l

# Production
./start.sh && ./start.sh -l

# Полная переустановка
make clean && make build && ./start.sh -d

# Backup и restart
make backup-db && ./start.sh -r

# Проверка всего
make status && make logs-app
```

---

💡 **Совет**: Сохраните этот файл в закладки для быстрого доступа!
