#!/usr/bin/env python3
"""
Скрипт для «раздвижения» уроков: сдвигает нумерацию начиная с указанного урока.

Использование:
    python shift_lessons.py <с_какого_урока> <на_сколько>

Пример: урок 07 отодвинуть на 3 позиции (07→10, 08→11, ...)
    python shift_lessons.py 7 3
"""

import argparse
import re
import sys
from pathlib import Path


LESSONS_DIR = Path(__file__).resolve().parent.parent / "lessons"
LESSON_PATTERN = re.compile(r"^(\d{2})_(.+)\.yaml$")


def get_lesson_files():
    """Возвращает список (номер, имя_файла, суффикс) для всех уроков."""
    if not LESSONS_DIR.exists():
        print(f"Ошибка: директория {LESSONS_DIR} не найдена", file=sys.stderr)
        sys.exit(1)
    result = []
    for f in LESSONS_DIR.iterdir():
        if not f.is_file() or not f.name.endswith(".yaml"):
            continue
        m = LESSON_PATTERN.match(f.name)
        if m:
            num = int(m.group(1))
            suffix = m.group(2)  # всё после "NN_"
            result.append((num, f.name, suffix))
    return sorted(result, key=lambda x: x[0], reverse=True)  # от большего к меньшему


def update_yaml_ids(content: str, new_id: int) -> str:
    """Подменяет id и order в начале YAML на new_id."""
    lines = content.split("\n")
    id_done = order_done = False
    out = []
    for line in lines:
        stripped = line.strip()
        if not id_done and (stripped.startswith("id:") or re.match(r"^id\s*:", stripped)):
            # Сохраняем отступ
            indent = line[: len(line) - len(line.lstrip())]
            out.append(f"{indent}id: {new_id}")
            id_done = True
        elif not order_done and (stripped.startswith("order:") or re.match(r"^order\s*:", stripped)):
            indent = line[: len(line) - len(line.lstrip())]
            out.append(f"{indent}order: {new_id}")
            order_done = True
        else:
            out.append(line)
    return "\n".join(out)


def main():
    parser = argparse.ArgumentParser(
        description="Раздвигает нумерацию уроков начиная с указанного номера"
    )
    parser.add_argument(
        "start",
        type=int,
        help="С какого урока начать сдвиг (например 7)",
    )
    parser.add_argument(
        "shift",
        type=int,
        help="На сколько позиций сдвинуть (например 3)",
    )
    args = parser.parse_args()

    if args.start < 1:
        print("Ошибка: номер урока должен быть >= 1", file=sys.stderr)
        sys.exit(1)
    if args.shift < 1:
        print("Ошибка: сдвиг должен быть >= 1", file=sys.stderr)
        sys.exit(1)

    all_lessons = get_lesson_files()
    if not all_lessons:
        print("Уроки не найдены.", file=sys.stderr)
        sys.exit(1)

    # Только уроки с номером >= start, уже отсортированы по убыванию
    to_shift = [(n, name, suf) for n, name, suf in all_lessons if n >= args.start]
    if not to_shift:
        print(f"Нет уроков с номером >= {args.start}", file=sys.stderr)
        sys.exit(1)

    max_num = max(n for n, _, _ in all_lessons)
    if max_num + args.shift > 99:
        print(
            f"Ошибка: после сдвига максимальный номер будет {max_num + args.shift} (допустимо до 99)",
            file=sys.stderr,
        )
        sys.exit(1)

    print(f"Сдвиг уроков >= {args.start} на +{args.shift}")
    for num, old_name, suffix in to_shift:
        new_num = num + args.shift
        new_name = f"{new_num:02d}_{suffix}.yaml"
        old_path = LESSONS_DIR / old_name
        new_path = LESSONS_DIR / new_name

        content = old_path.read_text(encoding="utf-8")
        content = update_yaml_ids(content, new_num)
        new_path.write_text(content, encoding="utf-8")
        old_path.unlink()
        print(f"  {old_name} -> {new_name} (id/order={new_num})")

    print("Готово.")


if __name__ == "__main__":
    main()
