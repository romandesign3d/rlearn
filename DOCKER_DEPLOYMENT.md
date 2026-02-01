# 🐳 Docker Deployment Guide

Полное руководство по развёртыванию Bash Learning App с использованием Docker, Nginx и SSL.

## 📋 Требования

- Docker 20.10+
- Docker Compose 2.0+
- Домен с A-записью, указывающей на ваш сервер (для production)

## 🚀 Быстрый старт

### 1. Режим разработки (локально)

Запуск на `localhost:8000` с hot reload:

```bash
./start.sh -d
# или
./start.sh --dev
```

Приложение будет доступно по адресу: **http://localhost:8000**

### 2. Получение SSL сертификата

**Перед production запуском** нужно получить SSL сертификат:

```bash
./start.sh -c your-domain.com admin@your-domain.com
```

Где:
- `your-domain.com` - ваш домен
- `admin@your-domain.com` - email для уведомлений от Let's Encrypt

После успешного получения сертификата:

```bash
# Откройте nginx/nginx.conf и замените DOMAIN на ваш домен
nano nginx/nginx.conf

# Найдите и замените:
ssl_certificate /etc/letsencrypt/live/DOMAIN/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/DOMAIN/privkey.pem;

# На:
ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;
```

### 3. Production запуск

После настройки сертификатов:

```bash
./start.sh
```

Приложение будет доступно по адресу: **https://your-domain.com**

## 🛠️ Управление

### Остановка

```bash
./start.sh -s
# или
./start.sh --stop
```

### Перезапуск

```bash
# Перезапуск production
./start.sh -r

# Перезапуск dev
./start.sh -r -d
```

### Просмотр логов

```bash
./start.sh -l
# или
./start.sh --logs

# Логи конкретного сервиса
docker-compose --profile dev logs -f app
docker-compose --profile prod logs -f app_prod
docker-compose --profile prod logs -f nginx
```

### Справка

```bash
./start.sh -h
# или
./start.sh --help
```

## 📁 Структура проекта

```
.
├── Dockerfile                  # Образ приложения
├── docker-compose.yml          # Оркестрация контейнеров
├── start.sh                    # Скрипт управления
├── .dockerignore              # Исключения для Docker build
├── .env.example               # Пример переменных окружения
│
├── app/                       # Код приложения
│   ├── main.py
│   ├── requirements.txt
│   ├── backend/
│   ├── lessons/
│   ├── static/
│   ├── templates/
│   └── data/                  # БД (volume)
│
├── nginx/                     # Конфигурации Nginx
│   ├── nginx.conf            # Production (HTTPS)
│   └── certbot.conf          # Для получения сертификатов (HTTP)
│
└── certbot/                   # SSL сертификаты
    ├── conf/                  # Конфигурация certbot
    └── www/                   # Webroot для challenge
```

## 🔧 Режимы работы

### Development Mode (`-d`)

- ✅ Hot reload (изменения в коде применяются автоматически)
- ✅ Прямой доступ к приложению на порту 8000
- ✅ Без SSL
- ✅ Отладочные логи

**Используется:**
- `docker-compose --profile dev`
- Команда: `uvicorn main:app --host 0.0.0.0 --port 8000 --reload`

### Certbot Mode (`-c`)

- ✅ Временный HTTP сервер для ACME challenge
- ✅ Получение SSL сертификатов от Let's Encrypt
- ✅ Автоматическая валидация домена

**Используется:**
- `docker-compose --profile certbot`
- Nginx с конфигом `certbot.conf`
- Certbot для получения сертификатов

### Production Mode (без аргументов)

- ✅ HTTPS с автоматическим HTTP -> HTTPS редиректом
- ✅ Nginx как reverse proxy
- ✅ Автоматическое обновление сертификатов
- ✅ Оптимизация production (gzip, кеширование)

**Используется:**
- `docker-compose --profile prod`
- Nginx с конфигом `nginx.conf`
- SSL/TLS с сертификатами Let's Encrypt

## 🔐 SSL сертификаты

### Получение сертификата

```bash
./start.sh -c example.com admin@example.com
```

Certbot использует **webroot** метод валидации:
1. Certbot запрашивает у Let's Encrypt challenge
2. Let's Encrypt делает HTTP запрос к `http://example.com/.well-known/acme-challenge/TOKEN`
3. Nginx отдаёт файл из `/var/www/certbot`
4. Сертификат выдаётся и сохраняется в `./certbot/conf/live/example.com/`

### Автоматическое обновление

Certbot контейнер автоматически обновляет сертификаты каждые 12 часов:

```yaml
entrypoint: "/bin/sh -c 'trap exit TERM; while :; do certbot renew; sleep 12h & wait $${!}; done;'"
```

### Ручное обновление

```bash
docker-compose --profile prod run --rm certbot renew
docker-compose --profile prod restart nginx
```

## 🗄️ База данных

SQLite база данных хранится в `./app/data/bash_learning.db` и монтируется как Docker volume.

### Backup

```bash
# Создание backup
docker exec bash_learning_app_prod sqlite3 /app/data/bash_learning.db ".backup '/app/data/backup_$(date +%Y%m%d_%H%M%S).db'"

# Или напрямую
cp ./app/data/bash_learning.db ./app/data/backup_$(date +%Y%m%d_%H%M%S).db
```

### Восстановление

```bash
cp ./app/data/backup_TIMESTAMP.db ./app/data/bash_learning.db
./start.sh -r
```

## 🔍 Мониторинг

### Проверка состояния контейнеров

```bash
docker-compose --profile prod ps
docker-compose --profile dev ps
```

### Использование ресурсов

```bash
docker stats bash_learning_app_prod
docker stats bash_learning_nginx
```

### Логи nginx

```bash
docker exec bash_learning_nginx tail -f /var/log/nginx/access.log
docker exec bash_learning_nginx tail -f /var/log/nginx/error.log
```

## 🐛 Troubleshooting

### Сертификат не получается

1. Проверьте, что домен указывает на ваш сервер:
   ```bash
   dig +short your-domain.com
   ```

2. Убедитесь, что порт 80 открыт:
   ```bash
   sudo netstat -tlnp | grep :80
   ```

3. Проверьте логи certbot:
   ```bash
   docker-compose --profile certbot logs certbot
   ```

### Production не запускается

1. Проверьте наличие сертификатов:
   ```bash
   ls -la ./certbot/conf/live/
   ```

2. Проверьте nginx конфигурацию:
   ```bash
   docker run --rm -v $(pwd)/nginx/nginx.conf:/etc/nginx/nginx.conf:ro nginx:alpine nginx -t -c /etc/nginx/nginx.conf
   ```

### Hot reload не работает в dev режиме

1. Проверьте, что код монтируется:
   ```bash
   docker exec bash_learning_app ls -la /app
   ```

2. Проверьте логи uvicorn:
   ```bash
   docker-compose --profile dev logs -f app
   ```

## 🚀 Deployment на сервер

### 1. Подготовка сервера

```bash
# Установка Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh

# Установка Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Клонирование репозитория
git clone YOUR_REPO_URL
cd bash-learning
```

### 2. Настройка домена

Убедитесь, что A-запись домена указывает на IP вашего сервера:

```
your-domain.com.  IN  A  YOUR_SERVER_IP
```

### 3. Получение сертификата

```bash
./start.sh -c your-domain.com admin@your-domain.com
```

### 4. Настройка nginx.conf

```bash
nano nginx/nginx.conf
# Замените DOMAIN на your-domain.com
```

### 5. Запуск production

```bash
./start.sh
```

## 📊 Performance оптимизация

В `nginx/nginx.conf` уже настроено:

- ✅ Gzip сжатие
- ✅ HTTP/2
- ✅ SSL session cache
- ✅ Keepalive connections
- ✅ Правильные таймауты

Для дополнительной оптимизации можно настроить:

- Кеширование статических файлов
- Rate limiting
- CDN для статики

## 🔒 Безопасность

- ✅ TLS 1.2 и 1.3 только
- ✅ HSTS заголовок
- ✅ Современные cipher suites
- ✅ SSL session cache
- ✅ Автоматическое обновление сертификатов

## 📝 Обновление приложения

```bash
# Остановка
./start.sh -s

# Получение обновлений
git pull

# Перезапуск
./start.sh -r    # для production
./start.sh -r -d # для dev
```

## 💡 Tips & Tricks

### Автоматический запуск при перезагрузке сервера

Контейнеры уже настроены с `restart: unless-stopped`, поэтому будут автоматически запускаться после перезагрузки сервера.

### Мониторинг сертификатов

```bash
docker-compose --profile prod exec certbot certbot certificates
```

### Проверка безопасности SSL

После запуска проверьте настройки SSL:
- https://www.ssllabs.com/ssltest/

---

🎉 **Готово! Ваше приложение развёрнуто и готово к использованию!**
