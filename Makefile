.PHONY: help dev prod cert stop restart logs clean build test

# Цвета для вывода
GREEN  := \033[0;32m
YELLOW := \033[1;33m
NC     := \033[0m

help: ## Показать эту справку
	@echo "$(GREEN)Bash Learning App - Makefile команды$(NC)"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  $(YELLOW)%-15s$(NC) %s\n", $$1, $$2}'

dev: ## Запустить в режиме разработки (localhost:8000)
	@echo "$(GREEN)🚀 Запуск development режима...$(NC)"
	./start.sh -d

prod: ## Запустить в production режиме
	@echo "$(GREEN)🚀 Запуск production режима...$(NC)"
	./start.sh

cert: ## Получить SSL сертификат (использование: make cert DOMAIN=example.com EMAIL=admin@example.com)
	@if [ -z "$(DOMAIN)" ]; then \
		echo "$(YELLOW)Использование: make cert DOMAIN=example.com EMAIL=admin@example.com$(NC)"; \
		exit 1; \
	fi
	@echo "$(GREEN)🔐 Получение сертификата для $(DOMAIN)...$(NC)"
	./start.sh -c $(DOMAIN) $(EMAIL)

stop: ## Остановить все контейнеры
	@echo "$(YELLOW)Остановка контейнеров...$(NC)"
	./start.sh -s

restart: ## Перезапустить контейнеры
	@echo "$(YELLOW)Перезапуск...$(NC)"
	./start.sh -r

restart-dev: ## Перезапустить в dev режиме
	@echo "$(YELLOW)Перезапуск dev режима...$(NC)"
	./start.sh -r -d

logs: ## Показать логи
	./start.sh -l

logs-app: ## Показать логи приложения
	docker-compose --profile dev --profile prod logs -f app app_prod 2>/dev/null || true

logs-nginx: ## Показать логи nginx
	docker-compose --profile prod logs -f nginx

build: ## Пересобрать Docker образы
	@echo "$(GREEN)🔨 Пересборка Docker образов...$(NC)"
	docker-compose build --no-cache

clean: ## Очистить временные файлы и volumes
	@echo "$(YELLOW)Очистка...$(NC)"
	./start.sh -s
	docker-compose --profile dev --profile prod --profile certbot down -v
	@echo "$(GREEN)✓ Очистка завершена$(NC)"

clean-db: ## Удалить базу данных (осторожно!)
	@echo "$(YELLOW)⚠️  Удаление базы данных...$(NC)"
	rm -f app/data/bash_learning.db
	@echo "$(GREEN)✓ База данных удалена$(NC)"

backup-db: ## Создать backup базы данных
	@echo "$(GREEN)💾 Создание backup...$(NC)"
	@mkdir -p app/data/backups
	@cp app/data/bash_learning.db app/data/backups/backup_$$(date +%Y%m%d_%H%M%S).db
	@echo "$(GREEN)✓ Backup создан в app/data/backups/$(NC)"

status: ## Показать статус контейнеров
	@echo "$(GREEN)📊 Статус контейнеров:$(NC)"
	@docker-compose --profile dev --profile prod ps

shell: ## Открыть shell в контейнере приложения
	@docker exec -it bash_learning_app sh 2>/dev/null || docker exec -it bash_learning_app_prod sh

shell-nginx: ## Открыть shell в контейнере nginx
	@docker exec -it bash_learning_nginx sh

test: ## Запустить тесты (если есть)
	@echo "$(YELLOW)Тесты пока не реализованы$(NC)"

install-local: ## Установить зависимости локально (без Docker)
	@echo "$(GREEN)📦 Установка зависимостей...$(NC)"
	cd app && python3 -m venv venv && source venv/bin/activate && pip install -r requirements.txt
	@echo "$(GREEN)✓ Зависимости установлены$(NC)"

run-local: ## Запустить локально (без Docker)
	@echo "$(GREEN)🚀 Локальный запуск...$(NC)"
	cd app && source venv/bin/activate && python main.py

check-ssl: ## Проверить информацию о SSL сертификате
	@docker-compose --profile prod exec certbot certbot certificates || echo "$(YELLOW)Сертификаты не найдены$(NC)"

renew-ssl: ## Обновить SSL сертификат
	@echo "$(GREEN)🔄 Обновление SSL сертификата...$(NC)"
	docker-compose --profile prod run --rm certbot renew
	docker-compose --profile prod restart nginx
	@echo "$(GREEN)✓ Сертификат обновлён$(NC)"
