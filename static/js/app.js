// Глобальное состояние приложения
const state = {
    lessons: [],
    progress: null,
    currentLesson: null,
    currentTask: null,
    currentTaskIndex: 0,
    locale: localStorage.getItem('locale') || 'ru'
};

// API функции
const API = {
    async getLessons() {
        const response = await fetch('/api/lessons');
        return await response.json();
    },
    
    async getLesson(lessonId) {
        const response = await fetch(`/api/lessons/${lessonId}`);
        if (!response.ok) {
            throw new Error('Failed to load lesson');
        }
        return await response.json();
    },
    
    async getProgress() {
        const response = await fetch('/api/progress');
        return await response.json();
    },
    
    async checkCommand(lessonId, taskId, command) {
        const response = await fetch('/api/check-command', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                lesson_id: lessonId,
                task_id: taskId,
                command: command
            })
        });
        return await response.json();
    },
    
    async resetProgress() {
        const response = await fetch('/api/progress/reset', {
            method: 'POST'
        });
        return await response.json();
    }
};

// Утилиты
const Utils = {
    getLocalizedText(textObj) {
        return textObj[state.locale] || textObj['ru'];
    },
    
    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        notification.textContent = message;
        notification.className = `notification ${type}`;
        notification.classList.add('show');
        
        setTimeout(() => {
            notification.classList.remove('show');
        }, 3000);
    },
    
    markdownToHtml(text) {
        // Простой парсер markdown
        let html = text;
        
        // Заголовки
        html = html.replace(/^### (.*$)/gim, '<h4>$1</h4>');
        html = html.replace(/^## (.*$)/gim, '<h3>$1</h3>');
        html = html.replace(/^# (.*$)/gim, '<h2>$1</h2>');
        
        // Код в строке
        html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
        
        // Блоки кода
        html = html.replace(/```bash\n([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
        html = html.replace(/```\n([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
        
        // Жирный текст
        html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        
        // Списки
        html = html.replace(/^\- (.*$)/gim, '<li>$1</li>');
        html = html.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
        
        // Параграфы
        html = html.split('\n\n').map(p => {
            if (p.trim() && !p.startsWith('<')) {
                return `<p>${p.trim()}</p>`;
            }
            return p;
        }).join('\n');
        
        return html;
    }
};

// Рендеринг компонентов
const Render = {
    lessonsMenu() {
        const menu = document.getElementById('lessons-menu');
        menu.innerHTML = '';
        
        state.lessons.forEach((lesson, index) => {
            const lessonProgress = state.progress.lessons[lesson.id];
            const isCompleted = lessonProgress?.completed || false;
            const isLocked = lesson.id !== 1 && !state.progress.lessons[lesson.id - 1]?.completed;
            const isActive = state.currentLesson?.id === lesson.id;
            
            const lessonItem = document.createElement('div');
            lessonItem.className = `lesson-item ${isCompleted ? 'completed' : ''} ${isLocked ? 'locked' : ''} ${isActive ? 'active' : ''}`;
            
            let statusText = '';
            let statusClass = '';
            
            if (isCompleted) {
                statusText = state.locale === 'ru' ? '✓ Пройдено' : '✓ Completed';
                statusClass = 'completed';
            } else if (!isLocked && lessonProgress) {
                statusText = state.locale === 'ru' ? '◷ В процессе' : '◷ In Progress';
                statusClass = 'in-progress';
            } else if (isLocked) {
                statusText = state.locale === 'ru' ? '🔒 Заблокировано' : '🔒 Locked';
                statusClass = 'locked';
            }
            
            lessonItem.innerHTML = `
                <div class="lesson-number">${state.locale === 'ru' ? 'Урок' : 'Lesson'} ${lesson.order}</div>
                <div class="lesson-name">${Utils.getLocalizedText(lesson.title)}</div>
                ${statusText ? `<div class="lesson-status ${statusClass}">${statusText}</div>` : ''}
            `;
            
            if (!isLocked) {
                lessonItem.addEventListener('click', () => {
                    loadLesson(lesson.id);
                });
            }
            
            menu.appendChild(lessonItem);
        });
    },
    
    lessonContent(lesson) {
        // Заголовок урока
        document.getElementById('lesson-title').textContent = Utils.getLocalizedText(lesson.title);
        document.getElementById('lesson-description').textContent = Utils.getLocalizedText(lesson.description);
        
        // Теория
        const theorySection = document.getElementById('theory-section');
        theorySection.innerHTML = '';
        
        lesson.theory.forEach(block => {
            const blockDiv = document.createElement('div');
            blockDiv.className = 'theory-block';
            
            const content = Utils.getLocalizedText(block.content);
            blockDiv.innerHTML = Utils.markdownToHtml(content);
            
            // Примеры
            if (block.examples && block.examples.length > 0) {
                block.examples.forEach(example => {
                    const exampleDiv = document.createElement('div');
                    exampleDiv.className = 'example';
                    exampleDiv.innerHTML = `
                        <div class="example-command">$ ${example.command}</div>
                        ${example.output ? `<div class="example-output">${example.output}</div>` : ''}
                        ${example.description ? `<div class="example-description">${Utils.getLocalizedText(example.description)}</div>` : ''}
                    `;
                    blockDiv.appendChild(exampleDiv);
                });
            }
            
            theorySection.appendChild(blockDiv);
        });
        
        // Первое задание
        this.currentTask(lesson);
    },
    
    currentTask(lesson) {
        const lessonProgress = state.progress.lessons[lesson.id];
        const currentTaskId = lessonProgress?.current_task_id || 1;
        
        // Находим индекс текущего задания
        state.currentTaskIndex = lesson.tasks.findIndex(t => t.id === currentTaskId);
        if (state.currentTaskIndex === -1) state.currentTaskIndex = 0;
        
        state.currentTask = lesson.tasks[state.currentTaskIndex];
        
        // Обновляем UI
        document.getElementById('task-title').textContent = state.locale === 'ru' ? 'Задание' : 'Task';
        document.getElementById('task-counter').textContent = `${state.currentTaskIndex + 1} / ${lesson.tasks.length}`;
        document.getElementById('task-description').textContent = Utils.getLocalizedText(state.currentTask.description);
        
        // Скрываем подсказки и решение
        document.getElementById('task-hints').innerHTML = '';
        document.getElementById('solution-section').style.display = 'none';
        
        // Фокус на инпут терминала
        document.getElementById('terminal-input').focus();
    }
};

// Загрузка урока
async function loadLesson(lessonId) {
    try {
        const lesson = await API.getLesson(lessonId);
        state.currentLesson = lesson;
        
        // Очистка терминала
        document.getElementById('terminal-output').innerHTML = '';
        
        Render.lessonContent(lesson);
        Render.lessonsMenu(); // Обновляем меню для подсветки активного урока
    } catch (error) {
        Utils.showNotification(
            state.locale === 'ru' ? 'Ошибка загрузки урока' : 'Error loading lesson',
            'error'
        );
    }
}

// Проверка команды
async function handleCommand(command) {
    if (!command.trim() || !state.currentLesson || !state.currentTask) return;
    
    // Добавляем команду в вывод терминала
    addToTerminal(`$ ${command}`, '');
    
    try {
        const result = await API.checkCommand(
            state.currentLesson.id,
            state.currentTask.id,
            command
        );
        
        // Выводим результат
        addToTerminal(result.output, result.correct ? 'success' : 'error');
        
        if (result.correct) {
            // Правильный ответ
            Utils.showNotification(
                state.locale === 'ru' ? '✓ Правильно!' : '✓ Correct!',
                'success'
            );
            
            // Проверяем завершение урока
            if (result.lesson_completed) {
                setTimeout(() => {
                    Utils.showNotification(
                        state.locale === 'ru' ? '🎉 Урок пройден! Следующий урок разблокирован.' : '🎉 Lesson completed! Next lesson unlocked.',
                        'success'
                    );
                }, 500);
            }
            
            // Переход к следующему заданию
            setTimeout(async () => {
                // Обновляем прогресс
                state.progress = await API.getProgress();
                
                if (state.currentTaskIndex < state.currentLesson.tasks.length - 1) {
                    // Есть еще задания
                    state.currentTaskIndex++;
                    Render.currentTask(state.currentLesson);
                } else {
                    // Урок завершен
                    Render.lessonsMenu();
                }
            }, 1500);
            
        } else {
            // Неправильный ответ
            Utils.showNotification(
                state.locale === 'ru' 
                    ? `Попытка ${result.attempts} из 3` 
                    : `Attempt ${result.attempts} of 3`,
                'error'
            );
            
            // Показываем подсказки
            if (state.currentTask.hints && result.attempts > 0) {
                const hintsToShow = Math.min(result.attempts, state.currentTask.hints.length);
                const hintsSection = document.getElementById('task-hints');
                hintsSection.innerHTML = '';
                
                for (let i = 0; i < hintsToShow; i++) {
                    const hint = document.createElement('div');
                    hint.className = 'hint';
                    hint.textContent = Utils.getLocalizedText(state.currentTask.hints[i]);
                    hintsSection.appendChild(hint);
                }
            }
            
            // Показываем решение после 3 попыток
            if (result.show_solution) {
                document.getElementById('solution-section').style.display = 'block';
                document.getElementById('solution-code').textContent = result.solution;
            }
        }
        
    } catch (error) {
        Utils.showNotification(
            state.locale === 'ru' ? 'Ошибка проверки команды' : 'Error checking command',
            'error'
        );
    }
}

// Добавление текста в терминал
function addToTerminal(text, className = '') {
    const output = document.getElementById('terminal-output');
    const line = document.createElement('div');
    line.className = `terminal-output-line ${className}`;
    line.textContent = text;
    output.appendChild(line);
    
    // Прокрутка вниз
    const terminal = document.getElementById('terminal');
    terminal.scrollTop = terminal.scrollHeight;
}

// Инициализация приложения
async function init() {
    try {
        // Загружаем данные
        [state.lessons, state.progress] = await Promise.all([
            API.getLessons(),
            API.getProgress()
        ]);
        
        // Устанавливаем локаль
        document.getElementById('locale-select').value = state.locale;
        
        // Рендерим меню
        Render.lessonsMenu();
        
        // Загружаем текущий урок
        if (state.progress.current_lesson_id <= state.lessons.length) {
            await loadLesson(state.progress.current_lesson_id);
        } else {
            await loadLesson(1);
        }
        
        // Обработчики событий
        
        // Смена локали
        document.getElementById('locale-select').addEventListener('change', async (e) => {
            state.locale = e.target.value;
            localStorage.setItem('locale', state.locale);
            
            // Перезагрузка интерфейса
            Render.lessonsMenu();
            if (state.currentLesson) {
                Render.lessonContent(state.currentLesson);
            }
        });
        
        // Ввод команды в терминале
        const terminalInput = document.getElementById('terminal-input');
        terminalInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const command = terminalInput.value.trim();
                if (command) {
                    handleCommand(command);
                    terminalInput.value = '';
                }
            }
        });
        
        // Сброс прогресса
        document.getElementById('reset-progress-btn').addEventListener('click', async () => {
            const confirmMessage = state.locale === 'ru' 
                ? 'Вы уверены, что хотите сбросить весь прогресс?' 
                : 'Are you sure you want to reset all progress?';
            
            if (confirm(confirmMessage)) {
                await API.resetProgress();
                state.progress = await API.getProgress();
                
                Utils.showNotification(
                    state.locale === 'ru' ? 'Прогресс сброшен' : 'Progress reset',
                    'info'
                );
                
                // Перезагрузка интерфейса
                Render.lessonsMenu();
                await loadLesson(1);
            }
        });
        
        Utils.showNotification(
            state.locale === 'ru' ? 'Добро пожаловать в Bash Learning!' : 'Welcome to Bash Learning!',
            'success'
        );
        
    } catch (error) {
        console.error('Initialization error:', error);
        Utils.showNotification(
            state.locale === 'ru' ? 'Ошибка инициализации приложения' : 'Application initialization error',
            'error'
        );
    }
}

// Запуск приложения
document.addEventListener('DOMContentLoaded', init);
