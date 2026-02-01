#!/bin/bash
set -e

export WEIGHT_DIR="${WEIGHT_DIR:-/data}"
export SHARED_VENV="${WEIGHT_DIR}/venv"
export PYTHON_BIN="${SHARED_VENV}/bin/python"
export UVICORN_BIN="${SHARED_VENV}/bin/uvicorn"
export NEW_INSTALL="${NEW_INSTALL:-false}"

echo "[entrypoint-full] WEIGHT_DIR=${WEIGHT_DIR}"
echo "[entrypoint-full] NEW_INSTALL=${NEW_INSTALL}"

# =============================================================================
# Функция для быстрого копирования из preinstalled в WEIGHT_DIR
# =============================================================================
copy_preinstalled_to_shared() {
    local component=$1
    local source_path=$2
    local target_path=$3
    local marker=$4
    
    echo "[entrypoint-full] Copying ${component}..."
    
    # Проверяем источник
    if [ ! -e "${source_path}" ]; then
        echo "[entrypoint-full] ERROR: Source ${source_path} not found!"
        return 1
    fi
    
    # Создаем родительскую директорию если нужно
    mkdir -p "$(dirname "${target_path}")"
    
    # Копируем с rsync для эффективности
    if [ -d "${source_path}" ]; then
        rsync -a --delete "${source_path}/" "${target_path}/"
    else
        rsync -a "${source_path}" "${target_path}"
    fi
    
    # Создаем маркер готовности
    if [ -n "${marker}" ]; then
        echo "copied_from_preinstalled=$(date -Iseconds)" > "${marker}"
    fi
    
    echo "[entrypoint-full] ✅ ${component} copied successfully"
    return 0
}

# =============================================================================
# Проверка необходимости установки
# =============================================================================
need_install=false

# Если NEW_INSTALL=true, игнорируем все маркеры и проводим установку
if [ "${NEW_INSTALL}" = "true" ]; then
    echo "[entrypoint-full] NEW_INSTALL=true, forcing fresh installation..."
    need_install=true
    
    # Удаляем все маркеры для полной переустановки
    rm -f "${WEIGHT_DIR}/.venv.ready"
    rm -f "${WEIGHT_DIR}/.block_sparse_attn.ready"
    rm -f "${WEIGHT_DIR}/.amt.ready"
    rm -f "${WEIGHT_DIR}/.amt_weights.ready"
else
    # Проверяем наличие shared venv
    if [ ! -f "${PYTHON_BIN}" ]; then
        echo "[entrypoint-full] Shared venv not found, installation needed..."
        need_install=true
    fi
    
    # Проверяем маркеры готовности
    if [ ! -f "${WEIGHT_DIR}/.venv.ready" ] || \
       [ ! -f "${WEIGHT_DIR}/.block_sparse_attn.ready" ] || \
       [ ! -f "${WEIGHT_DIR}/.amt.ready" ] || \
       [ ! -f "${WEIGHT_DIR}/.amt_weights.ready" ]; then
        echo "[entrypoint-full] Some components not ready, installation needed..."
        need_install=true
    fi
fi

# =============================================================================
# Быстрое копирование из preinstalled (если нужна установка)
# =============================================================================
if [ "${need_install}" = "true" ]; then
    echo "[entrypoint-full] Starting fast deployment from preinstalled image..."
    
    # 1. Копируем виртуальное окружение
    copy_preinstalled_to_shared \
        "venv" \
        "/preinstalled/venv" \
        "${SHARED_VENV}" \
        "${WEIGHT_DIR}/.venv.ready" || exit 1
    
    # 2. Копируем Block-Sparse-Attention
    copy_preinstalled_to_shared \
        "Block-Sparse-Attention" \
        "/preinstalled/Block-Sparse-Attention" \
        "${WEIGHT_DIR}/Block-Sparse-Attention" \
        "${WEIGHT_DIR}/.block_sparse_attn.ready" || exit 1
    
    # 3. Копируем AMT
    copy_preinstalled_to_shared \
        "AMT" \
        "/preinstalled/AMT" \
        "${WEIGHT_DIR}/AMT" \
        "${WEIGHT_DIR}/.amt.ready" || exit 1
    
    # 4. Копируем веса AMT
    copy_preinstalled_to_shared \
        "AMT weights" \
        "/preinstalled/pretrained" \
        "${WEIGHT_DIR}/pretrained" \
        "${WEIGHT_DIR}/.amt_weights.ready" || exit 1
    
    echo "[entrypoint-full] ✅ All components deployed successfully"
    
    # Проверяем что Block-Sparse-Attention импортируется
    if "${PYTHON_BIN}" -c "import block_sparse_attn" 2>/dev/null; then
        echo "[entrypoint-full] ✅ Block-Sparse-Attention import test passed"
    else
        echo "[entrypoint-full] WARNING: Block-Sparse-Attention import test failed, but continuing..."
    fi
else
    echo "[entrypoint-full] ✅ Shared dependencies already deployed, skipping..."
fi

# =============================================================================
# Устанавливаем diffsynth в editable mode (всегда переустанавливаем после копирования)
# =============================================================================
echo "[entrypoint-full] Installing diffsynth in editable mode..."
cd /app

# Проверяем какой pip используется
PIP_BIN="${SHARED_VENV}/bin/pip"
PYTHON_BIN="${SHARED_VENV}/bin/python"

if [ ! -f "${PIP_BIN}" ]; then
    echo "[entrypoint-full] ERROR: pip not found at ${PIP_BIN}"
    exit 1
fi

# Проверяем что pip действительно из правильного venv
PIP_PYTHON=$("${PIP_BIN}" --version 2>&1 | head -1)
echo "[entrypoint-full] Using pip from: ${PIP_BIN}"
echo "[entrypoint-full] Pip Python: ${PIP_PYTHON}"

# Удаляем все следы diffsynth из shared venv
echo "[entrypoint-full] Removing old diffsynth installation..."
"${PIP_BIN}" uninstall -y diffsynth > /dev/null 2>&1 || true
rm -rf "${SHARED_VENV}/lib/python3.11/site-packages/diffsynth"* 2>/dev/null || true
rm -rf "${SHARED_VENV}/lib/python3.11/site-packages/diffsynth.egg-info" 2>/dev/null || true

# Устанавливаем заново с явным указанием python
echo "[entrypoint-full] Installing diffsynth with ${PYTHON_BIN}..."
"${PYTHON_BIN}" -m pip install -e . --no-deps > /tmp/pip_install.log 2>&1 || {
    echo "[entrypoint-full] WARNING: pip install had issues, but continuing..."
    cat /tmp/pip_install.log | grep -i error || true
}
echo "[entrypoint-full] ✅ diffsynth installation completed"

# Проверяем что установка прошла успешно
if "${PYTHON_BIN}" -m pip show diffsynth > /dev/null 2>&1; then
    INSTALLED_LOCATION=$("${PYTHON_BIN}" -m pip show diffsynth | grep "Location:" | awk '{print $2}')
    echo "[entrypoint-full] ✅ diffsynth verified at: ${INSTALLED_LOCATION}"
    if [[ "${INSTALLED_LOCATION}" == *"/preinstalled"* ]]; then
        echo "[entrypoint-full] ❌ ERROR: diffsynth installed in wrong location!"
        exit 1
    fi
else
    echo "[entrypoint-full] ❌ WARNING: diffsynth installation verification failed!"
fi

# =============================================================================
# Запуск приложения
# =============================================================================
echo "[entrypoint-full] Starting application with shared venv Python..."

# Активируем shared venv перед запуском (изменяет PATH и VIRTUAL_ENV)
source "${SHARED_VENV}/bin/activate"

# Экспортируем VIRTUAL_ENV и PATH для дочерних процессов (Ray workers)
export VIRTUAL_ENV="${SHARED_VENV}"
export PATH="${SHARED_VENV}/bin:${PATH}"

# Проверяем что мы используем правильный python
CURRENT_PYTHON=$(which python)
echo "[entrypoint-full] Current Python: ${CURRENT_PYTHON}"
echo "[entrypoint-full] Expected Python: ${PYTHON_BIN}"

if [ "${CURRENT_PYTHON}" != "${PYTHON_BIN}" ]; then
    echo "[entrypoint-full] WARNING: Python path mismatch! Using explicit path."
    export PYTHON="${PYTHON_BIN}"
fi

if [ $# -eq 0 ]; then
    # По умолчанию запускаем uvicorn с явным указанием python
    PORT="${PORT:-8000}"
    WORKERS="${UVICORN_WORKERS:-1}"
    echo "[entrypoint-full] Starting uvicorn with ${PYTHON_BIN}..."
    exec "${PYTHON_BIN}" -m uvicorn flashvsr_api.app:app --host 0.0.0.0 --port "${PORT}" --workers "${WORKERS}"
else
    # Иначе выполняем переданную команду
    exec "$@"
fi