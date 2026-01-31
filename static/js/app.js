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
    },

    async resetLessonProgress(lessonId) {
        const response = await fetch(`/api/progress/reset/${lessonId}`, {
            method: 'POST'
        });
        return await response.json();
    },

    async reloadLessons() {
        const response = await fetch('/api/reload-lessons', {
            method: 'POST'
        });
        if (!response.ok) {
            throw new Error('Failed to reload lessons');
        }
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

        // ВАЖНО: Блоки кода нужно обрабатывать ПЕРВЫМИ, до инлайн-кода!
        // Блоки кода с указанием языка (```bash ... ```)
        html = html.replace(/```bash\s*\n([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
        // Блоки кода без языка (``` ... ```)
        html = html.replace(/```\s*\n([\s\S]*?)```/g, '<pre><code>$1</code></pre>');

        // Заголовки
        html = html.replace(/^### (.*$)/gim, '<h4>$1</h4>');
        html = html.replace(/^## (.*$)/gim, '<h3>$1</h3>');
        html = html.replace(/^# (.*$)/gim, '<h2>$1</h2>');

        // Жирный текст
        html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

        // Код в строке (обрабатываем ПОСЛЕ блоков кода)
        html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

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

        // Скрываем подсказки, решение и альтернативные решения
        document.getElementById('task-hints').innerHTML = '';
        document.getElementById('solution-section').style.display = 'none';
        document.getElementById('alternative-solutions-section').style.display = 'none';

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

        // Прокрутка к началу контента
        const contentAreaLoad = document.querySelector('.content-area');
        console.log('[DEBUG scroll] loadLesson (scroll up):', {
            contentArea: !!contentAreaLoad,
            scrollHeight: contentAreaLoad?.scrollHeight,
            clientHeight: contentAreaLoad?.clientHeight,
            overflowY: contentAreaLoad ? getComputedStyle(contentAreaLoad).overflowY : null
        });
        contentAreaLoad.scrollTop = 0;
    } catch (error) {
        // Если урок заблокирован (403), показываем специальное сообщение
        if (error.message.includes('403') || error.message.includes('Forbidden')) {
            Utils.showNotification(
                state.locale === 'ru' ? '🔒 Этот урок заблокирован. Пройдите предыдущий урок.' : '🔒 This lesson is locked. Complete the previous lesson.',
                'error'
            );
        } else {
            Utils.showNotification(
                state.locale === 'ru' ? 'Ошибка загрузки урока' : 'Error loading lesson',
                'error'
            );
        }
        console.error('Load lesson error:', error);
    }
}

// Проверка команды
async function handleCommand(command) {
    console.log('[DEBUG] handleCommand called with:', command);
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
            
            // Прокручиваем блок с теорией вниз при правильном ответе (аналогично прокрутке вверх при загрузке урока)
            setTimeout(() => {
                const contentArea = document.querySelector('.content-area');
                console.log('[DEBUG scroll] correct answer:', {
                    contentArea: !!contentArea,
                    scrollHeight: contentArea?.scrollHeight,
                    clientHeight: contentArea?.clientHeight,
                    scrollTopBefore: contentArea?.scrollTop,
                    overflowY: contentArea ? getComputedStyle(contentArea).overflowY : null
                });
                if (contentArea) {
                    contentArea.scrollTop = contentArea.scrollHeight;
                    console.log('[DEBUG scroll] scrollTop after:', contentArea.scrollTop);
                }
            }, 100);

            // Обновляем прогресс сразу
            state.progress = await API.getProgress();

            // Показываем альтернативные решения, если они есть
            if (result.alternative_solutions && result.alternative_solutions.length > 0) {
                const altSection = document.getElementById('alternative-solutions-section');
                const altList = document.getElementById('alternative-solutions-list');
                const nextBtn = document.getElementById('next-task-btn');

                // Обновляем заголовок в зависимости от локали
                altSection.querySelector('h4').textContent =
                    state.locale === 'ru' ? '💡 Альтернативные решения:' : '💡 Alternative solutions:';

                altList.innerHTML = '';
                result.alternative_solutions.forEach(solution => {
                    const solutionDiv = document.createElement('div');
                    solutionDiv.className = 'alternative-solution';
                    solutionDiv.innerHTML = `<pre><code>${solution}</code></pre>`;
                    altList.appendChild(solutionDiv);
                });

                // Обновляем текст кнопки в зависимости от того, последнее ли это задание
                const isLastTask = state.currentTaskIndex >= state.currentLesson.tasks.length - 1;
                if (isLastTask) {
                    nextBtn.textContent = state.locale === 'ru' ? '🎉 Завершить урок' : '🎉 Complete lesson';
                } else {
                    nextBtn.textContent = state.locale === 'ru' ? 'Следующее задание →' : 'Next task →';
                }

                altSection.style.display = 'block';
            } else {
                // Если нет альтернативных решений, переходим автоматически через короткую задержку
                setTimeout(() => {
                    proceedToNextTask();
                }, 1500);
            }

            // Проверяем завершение урока
            if (result.lesson_completed) {
                setTimeout(() => {
                    Utils.showNotification(
                        state.locale === 'ru' ? '🎉 Урок пройден! Следующий урок разблокирован.' : '🎉 Lesson completed! Next lesson unlocked.',
                        'success'
                    );
                }, 500);
            }

        } else {
            // Неправильный ответ
            Utils.showNotification(
                state.locale === 'ru'
                    ? `Попытка ${result.attempts} из 3`
                    : `Attempt ${result.attempts} of 3`,
                'error'
            );
            
            // Прокручиваем блок с теорией вниз при неправильном ответе (аналогично прокрутке вверх при загрузке урока)
            setTimeout(() => {
                const contentArea = document.querySelector('.content-area');
                console.log('[DEBUG scroll] wrong answer:', {
                    contentArea: !!contentArea,
                    scrollHeight: contentArea?.scrollHeight,
                    clientHeight: contentArea?.clientHeight,
                    scrollTopBefore: contentArea?.scrollTop,
                    overflowY: contentArea ? getComputedStyle(contentArea).overflowY : null
                });
                if (contentArea) {
                    contentArea.scrollTop = contentArea.scrollHeight;
                    console.log('[DEBUG scroll] scrollTop after:', contentArea.scrollTop);
                }
            }, 100);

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

// Функция для перехода к следующему заданию
async function proceedToNextTask() {
    if (state.currentTaskIndex < state.currentLesson.tasks.length - 1) {
        // Есть еще задания
        state.currentTaskIndex++;
        Render.currentTask(state.currentLesson);
    } else {
        // Урок завершен
        Render.lessonsMenu();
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

        // Кнопка "Следующее задание"
        document.getElementById('next-task-btn').addEventListener('click', () => {
            proceedToNextTask();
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

        // Обновление уроков
        document.getElementById('reload-lessons-btn').addEventListener('click', async () => {
            try {
                const btn = document.getElementById('reload-lessons-btn');
                btn.style.transform = 'rotate(180deg)';
                btn.disabled = true;

                await API.reloadLessons();

                // Если мы в уроке, сбрасываем его прогресс и обновляем
                if (state.currentLesson) {
                    await API.resetLessonProgress(state.currentLesson.id);
                    // Обновляем общий прогресс в стейте
                    state.progress = await API.getProgress();
                    await loadLesson(state.currentLesson.id);
                } else {
                    // Просто обновляем меню, если урок не открыт
                    state.lessons = await API.getLessons();
                    Render.lessonsMenu();
                }

                Utils.showNotification(
                    state.locale === 'ru' ? 'Уроки обновлены и сброшены' : 'Lessons reloaded and reset',
                    'success'
                );
            } catch (error) {
                console.error('Reload error:', error);
                Utils.showNotification(
                    state.locale === 'ru' ? 'Ошибка обновления уроков' : 'Error reloading lessons',
                    'error'
                );
            } finally {
                const btn = document.getElementById('reload-lessons-btn');
                setTimeout(() => {
                    btn.style.transform = 'none';
                    btn.disabled = false;
                }, 500);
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
