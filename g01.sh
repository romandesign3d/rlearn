#!/usr/bin/env bash
#Если это обычный файл, мы должны вывести его размер (команда stat или du).
#Если это директория, мы должны вывести список файлов внутри.
#Если аргумент не передан или файл не существует, скрипт должен выдать ошибку и завершиться.

path="${1:?error: first argument is required}"

# Проверяем существование пути
if [[ ! -e "$path" ]]; then
    echo "error: path does not exist" >&2
    exit 1
fi

out=""
if [[ -f "$path" ]]; then
    # Получаем размер файла (для macOS используем -f%z, для Linux -c%s)
    out=$(stat -f%z "$path")
elif [[ -d "$path" ]]; then
    # Получаем список файлов в директории
    out=$(ls "$path")
else
    out="Missing path"
fi
echo "$out" 