#!/bin/bash

# Цвета для вывода
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Функция помощи
show_help() {
    echo -e "${GREEN}Bash Learning App - Docker Management${NC}"
    echo ""
    echo "Использование: ./start.sh [OPTION]"
    echo ""
    echo "Опции:"
    echo "  -d, --dev        Запуск в режиме разработки (localhost:8000)"
    echo "  -c, --cert       Режим получения SSL сертификатов"
    echo "  -s, --stop       Остановить все контейнеры"
    echo "  -r, --restart    Перезапустить контейнеры"
    echo "  -l, --logs       Показать логи"
    echo "  -h, --help       Показать эту справку"
    echo "  (без аргументов) Запуск в production режиме"
    echo ""
    echo "Примеры:"
    echo "  ./start.sh -d              # Запуск для разработки"
    echo "  ./start.sh -c example.com  # Получение сертификата для example.com"
    echo "  ./start.sh                 # Запуск production"
}

# Функция для остановки контейнеров
stop_containers() {
    echo -e "${YELLOW}Остановка контейнеров...${NC}"
    docker-compose --profile dev --profile prod --profile certbot down
    echo -e "${GREEN}✓ Контейнеры остановлены${NC}"
}

# Функция для показа логов
show_logs() {
    docker-compose --profile dev --profile prod --profile certbot logs -f
}

# Функция запуска в dev режиме
start_dev() {
    echo -e "${GREEN}🚀 Запуск в режиме разработки...${NC}"
    echo -e "${YELLOW}Приложение будет доступно на http://localhost:8000${NC}"
    
    # Останавливаем другие профили
    docker-compose --profile prod --profile certbot down 2>/dev/null
    
    # Запускаем dev профиль
    docker-compose --profile dev up --build -d
    
    echo -e "${GREEN}✓ Приложение запущено${NC}"
    echo -e "Логи: ${YELLOW}docker-compose --profile dev logs -f${NC}"
}

# Функция получения сертификатов
get_certificate() {
    DOMAIN=$1
    EMAIL=$2
    
    if [ -z "$DOMAIN" ]; then
        echo -e "${RED}✗ Ошибка: не указан домен${NC}"
        echo "Использование: ./start.sh -c DOMAIN [EMAIL]"
        exit 1
    fi
    
    if [ -z "$EMAIL" ]; then
        echo -e "${YELLOW}Email не указан. Certbot запросит его интерактивно.${NC}"
    fi
    
    echo -e "${GREEN}🔐 Получение SSL сертификата для ${DOMAIN}${NC}"
    
    # Останавливаем другие профили
    docker-compose --profile dev --profile prod down 2>/dev/null
    
    # Запускаем nginx для certbot
    docker-compose --profile certbot up -d nginx_certbot app_prod
    
    echo -e "${YELLOW}Ожидание запуска nginx...${NC}"
    sleep 5
    
    # Запускаем certbot для получения сертификата
    if [ -z "$EMAIL" ]; then
        docker-compose run --rm certbot certonly \
            --webroot \
            --webroot-path=/var/www/certbot \
            -d "$DOMAIN" \
            --agree-tos
    else
        docker-compose run --rm certbot certonly \
            --webroot \
            --webroot-path=/var/www/certbot \
            -d "$DOMAIN" \
            --email "$EMAIL" \
            --agree-tos \
            --non-interactive
    fi
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Сертификат успешно получен!${NC}"
        echo -e "${YELLOW}Обновите nginx/nginx.conf: замените DOMAIN на ${DOMAIN}${NC}"
        echo -e "${YELLOW}Затем запустите: ./start.sh (без аргументов)${NC}"
        
        # Останавливаем certbot режим
        docker-compose --profile certbot down
    else
        echo -e "${RED}✗ Ошибка получения сертификата${NC}"
        docker-compose --profile certbot down
        exit 1
    fi
}

# Функция запуска в production режиме
start_production() {
    echo -e "${GREEN}🚀 Запуск в production режиме...${NC}"
    
    # Проверяем, что сертификаты существуют
    if [ ! -d "./certbot/conf/live" ] || [ -z "$(ls -A ./certbot/conf/live 2>/dev/null)" ]; then
        echo -e "${RED}✗ Ошибка: SSL сертификаты не найдены${NC}"
        echo -e "${YELLOW}Сначала получите сертификат: ./start.sh -c YOUR_DOMAIN${NC}"
        exit 1
    fi
    
    # Проверяем, что nginx.conf настроен
    if grep -q "DOMAIN" nginx/nginx.conf; then
        echo -e "${RED}✗ Ошибка: nginx/nginx.conf не настроен${NC}"
        echo -e "${YELLOW}Замените DOMAIN на ваш домен в nginx/nginx.conf${NC}"
        exit 1
    fi
    
    # Останавливаем другие профили
    docker-compose --profile dev --profile certbot down 2>/dev/null
    
    # Запускаем production профиль
    docker-compose --profile prod up --build -d
    
    echo -e "${GREEN}✓ Приложение запущено в production режиме${NC}"
    echo -e "Логи: ${YELLOW}docker-compose --profile prod logs -f${NC}"
}

# Основная логика
case "$1" in
    -d|--dev)
        start_dev
        ;;
    -c|--cert)
        get_certificate "$2" "$3"
        ;;
    -s|--stop)
        stop_containers
        ;;
    -r|--restart)
        stop_containers
        if [ "$2" == "-d" ] || [ "$2" == "--dev" ]; then
            start_dev
        else
            start_production
        fi
        ;;
    -l|--logs)
        show_logs
        ;;
    -h|--help)
        show_help
        ;;
    "")
        start_production
        ;;
    *)
        echo -e "${RED}✗ Неизвестная опция: $1${NC}"
        show_help
        exit 1
        ;;
esac
