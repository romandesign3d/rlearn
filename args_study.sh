#!/usr/bin/env bash

echo "show args"

# первый аргумент обязательный иначе ошибка
arg1=${1:?error: first argument is required}
echo "\$1 = $arg1"

# второй аргумент по умолчанию "default" если не передан

arg2=${2:-"default"}
echo "\$2 = $arg2"

# перебор в цикле всех аргументов
for arg in "$@"; do
    echo "\$arg = $arg"
done

# перебор в цикле всех аргументов начиная с второго
for arg in "${@:2}"; do
    echo "\$arg = $arg"
done


