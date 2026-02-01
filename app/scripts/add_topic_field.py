#!/usr/bin/env python3
"""
Добавляет поле topic: bash в YAML файлы уроков Bash
"""
import os
from pathlib import Path

lessons_dir = Path("../lessons/bash")

for yaml_file in lessons_dir.glob("*.yaml"):
    with open(yaml_file, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Проверяем, есть ли уже topic
    if 'topic:' not in content:
        # Вставляем topic после order
        lines = content.split('\n')
        new_lines = []
        for line in lines:
            new_lines.append(line)
            if line.startswith('order:'):
                new_lines.append('topic: bash')
        
        with open(yaml_file, 'w', encoding='utf-8') as f:
            f.write('\n'.join(new_lines))
        
        print(f"✓ Added topic to {yaml_file.name}")
    else:
        print(f"○ Topic already exists in {yaml_file.name}")

print("\nDone!")
