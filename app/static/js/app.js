// Глобальное состояние приложения
const state = {
    topics: [],
    currentTopic: null,
    lessons: [],
    progress: {},
    currentLesson: null,
    currentTask: null,
    currentTaskIndex: 0,
    locale: localStorage.getItem('locale') || 'ru'
};

// Переводы для UI элементов
const i18n = {
    ru: {
        reset_lesson: 'Сбросить урок',
        unlock_all: 'Открыть все уроки',
        next_task: 'Следующее задание →',
        alt_solutions: '💡 Альтернативные решения:'
    },
    en: {
        reset_lesson: 'Reset Lesson',
        unlock_all: 'Unlock All Lessons',
        next_task: 'Next Task →',
        alt_solutions: '💡 Alternative Solutions:'
    }
};

// API функции
const API = {
    async getTopics() {
        const response = await fetch('/api/topics');
        return await response.json();
    },

    async getTopicLessons(topicSlug) {
        const response = await fetch(`/api/topics/${topicSlug}/lessons`);
        return await response.json();
    },

    async getLesson(topicSlug, lessonId) {
        const response = await fetch(`/api/topics/${topicSlug}/lessons/${lessonId}`);
        if (!response.ok) {
            throw new Error('Failed to load lesson');
        }
        return await response.json();
    },

    async getProgress() {
        const response = await fetch('/api/progress');
        return await response.json();
    },

    async getTopicProgress(topicSlug) {
        const response = await fetch(`/api/topics/${topicSlug}/progress`);
        return await response.json();
    },

    async checkCommand(topicSlug, lessonId, taskId, command) {
        const response = await fetch(`/api/topics/${topicSlug}/check-command`, {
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

    async resetLessonProgress(topicSlug, lessonId) {
        const response = await fetch(`/api/topics/${topicSlug}/progress/reset/${lessonId}`, {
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
    
    updateUITexts() {
        // Обновляем все элементы с data-i18n
        document.querySelectorAll('[data-i18n]').forEach(element => {
            const key = element.getAttribute('data-i18n');
            if (i18n[state.locale] && i18n[state.locale][key]) {
                element.textContent = i18n[state.locale][key];
            }
        });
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
        let html = text;
        html = html.replace(/```bash\s*\n([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
        html = html.replace(/```sql\s*\n([\s\S]*?)```/g, '<pre><code class="sql">$1</code></pre>');
        html = html.replace(/```\s*\n([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
        html = html.replace(/^### (.*$)/gim, '<h4>$1</h4>');
        html = html.replace(/^## (.*$)/gim, '<h3>$1</h3>');
        html = html.replace(/^# (.*$)/gim, '<h2>$1</h2>');
        html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
        html = html.replace(/^\- (.*$)/gim, '<li>$1</li>');
        html = html.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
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
    topicsMenu() {
        const container = document.getElementById('topics-container');
        if (!container) return;
        
        container.innerHTML = '';
        
        state.topics.forEach(topic => {
            const topicBtn = document.createElement('button');
            topicBtn.className = `topic-btn ${state.currentTopic?.slug === topic.slug ? 'active' : ''}`;
            topicBtn.textContent = topic.name;
            topicBtn.onclick = () => selectTopic(topic.slug);
            container.appendChild(topicBtn);
        });
    },

    lessonsMenu() {
        const menu = document.getElementById('lessons-menu');
        menu.innerHTML = '';

        const topicProgress = state.progress[state.currentTopic?.slug] || { lessons: {}, current_lesson_id: 1 };
        
        console.log('🔍 Debug lessonsMenu:');
        console.log('  - currentTopic:', state.currentTopic);
        console.log('  - state.progress:', state.progress);
        console.log('  - topicProgress:', topicProgress);
        console.log('  - topicProgress.lessons:', topicProgress.lessons);
        console.log('  - state.lessons:', state.lessons);

        state.lessons.forEach((lesson, index) => {
            const lessonProgress = topicProgress.lessons?.[lesson.id];
            const isCompleted = lessonProgress?.completed || false;
            
            // Проверяем блокировку: первый урок всегда доступен, остальные - если предыдущий пройден
            let isLocked = false;
            if (index > 0) {
                const prevLesson = state.lessons[index - 1];
                isLocked = !topicProgress.lessons?.[prevLesson.id]?.completed;
            }
            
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
        document.getElementById('lesson-title').textContent = Utils.getLocalizedText(lesson.title);
        document.getElementById('lesson-description').textContent = Utils.getLocalizedText(lesson.description);

        const theorySection = document.getElementById('theory-section');
        theorySection.innerHTML = '';

        lesson.theory.forEach(block => {
            const blockDiv = document.createElement('div');
            blockDiv.className = 'theory-block';

            const content = Utils.getLocalizedText(block.content);
            blockDiv.innerHTML = Utils.markdownToHtml(content);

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

        this.currentTask(lesson);
    },

    currentTask(lesson) {
        const topicProgress = state.progress[state.currentTopic?.slug] || { lessons: {}, current_lesson_id: 1 };
        const lessonProgress = topicProgress.lessons[lesson.id];
        const currentTaskId = lessonProgress?.current_task_id || lesson.tasks[0]?.id || 1;

        state.currentTaskIndex = lesson.tasks.findIndex(t => t.id === currentTaskId);
        if (state.currentTaskIndex === -1) state.currentTaskIndex = 0;

        state.currentTask = lesson.tasks[state.currentTaskIndex];

        document.getElementById('task-title').textContent = state.locale === 'ru' ? 'Задание' : 'Task';
        document.getElementById('task-counter').textContent = `${state.currentTaskIndex + 1} / ${lesson.tasks.length}`;
        document.getElementById('task-description').textContent = Utils.getLocalizedText(state.currentTask.description);

        document.getElementById('task-hints').innerHTML = '';
        document.getElementById('solution-section').style.display = 'none';
        document.getElementById('alternative-solutions-section').style.display = 'none';

        // Многострочный ввод
        setupTerminalInput(state.currentTask.multiline || false);
    }
};

// Настройка терминала (однострочный или многострочный)
function setupTerminalInput(isMultiline) {
    const terminalInputContainer = document.getElementById('terminal-input-container');
    terminalInputContainer.innerHTML = '';

    // Управление видимостью prompt и terminal-output
    const promptElement = document.querySelector('.terminal-input-line .prompt');
    if (promptElement) {
        promptElement.style.display = isMultiline ? 'none' : 'inline';
    }
    
    const terminalOutput = document.getElementById('terminal-output');
    if (terminalOutput) {
        terminalOutput.style.display = isMultiline ? 'none' : 'block';
        // Очистить вывод при переключении на многострочный режим
        if (isMultiline) {
            terminalOutput.innerHTML = '';
        }
    }

    if (isMultiline) {
        // Многострочный ввод
        const wrapper = document.createElement('div');
        wrapper.className = 'multiline-input-wrapper';
        
        const textarea = document.createElement('textarea');
        textarea.id = 'terminal-input';
        textarea.className = 'terminal-input multiline';
        textarea.placeholder = state.locale === 'ru' ? 
            'Введите команду (Shift+Enter для отправки)...' : 
            'Enter command (Shift+Enter to submit)...';
        textarea.rows = 7;
        
        const submitBtn = document.createElement('button');
        submitBtn.id = 'submit-btn';
        submitBtn.className = 'submit-btn';
        submitBtn.textContent = state.locale === 'ru' ? 'Отправить' : 'Submit';
        submitBtn.onclick = () => {
            const command = textarea.value.trim();
            if (command) {
                handleCommand(command);
                textarea.value = '';
            }
        };
        
        textarea.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.shiftKey) {
                e.preventDefault();
                submitBtn.click();
            }
        });
        
        wrapper.appendChild(textarea);
        wrapper.appendChild(submitBtn);
        terminalInputContainer.appendChild(wrapper);
    } else {
        // Однострочный ввод
        const input = document.createElement('input');
        input.type = 'text';
        input.id = 'terminal-input';
        input.className = 'terminal-input';
        input.placeholder = state.locale === 'ru' ? 'Введите команду...' : 'Enter command...';
        
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const command = input.value.trim();
                if (command) {
                    handleCommand(command);
                    input.value = '';
                }
            }
        });
        
        terminalInputContainer.appendChild(input);
    }

    // Фокус на ввод
    document.getElementById('terminal-input').focus();
}

// Выбор темы
async function selectTopic(topicSlug) {
    state.currentTopic = state.topics.find(t => t.slug === topicSlug);
    localStorage.setItem('currentTopic', topicSlug);
    
    // Загружаем уроки темы
    state.lessons = await API.getTopicLessons(topicSlug);
    
    // Загружаем прогресс по теме
    const topicProgress = await API.getTopicProgress(topicSlug);
    state.progress[topicSlug] = topicProgress;
    
    Render.topicsMenu();
    Render.lessonsMenu();
    
    // Загружаем первый урок
    if (state.lessons.length > 0) {
        await loadLesson(state.lessons[0].id);
    }
}

// Загрузка урока
async function loadLesson(lessonId) {
    try {
        const lesson = await API.getLesson(state.currentTopic.slug, lessonId);
        state.currentLesson = lesson;

        document.getElementById('terminal-output').innerHTML = '';
        Render.lessonContent(lesson);
        Render.lessonsMenu();

        const contentAreaLoad = document.querySelector('.content-area');
        contentAreaLoad.scrollTop = 0;
    } catch (error) {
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
    if (!command.trim() || !state.currentLesson || !state.currentTask) return;

    // Не показываем команду с промптом для многострочного ввода (SQL, Python)
    const isMultiline = state.currentTask.multiline || false;
    if (!isMultiline) {
        addToTerminal(`$ ${command}`, '');
    }

    try {
        const result = await API.checkCommand(
            state.currentTopic.slug,
            state.currentLesson.id,
            state.currentTask.id,
            command
        );

        addToTerminal('', result.output);

        if (result.correct) {
            Utils.showNotification(
                state.locale === 'ru' ? '✓ Правильно!' : '✓ Correct!',
                'success'
            );

            const hasAlternativeSolutions = result.alternative_solutions && result.alternative_solutions.length > 0;
            
            if (hasAlternativeSolutions) {
                const altSection = document.getElementById('alternative-solutions-section');
                const altList = document.getElementById('alternative-solutions-list');
                altList.innerHTML = '';
                
                result.alternative_solutions.forEach(solution => {
                    const li = document.createElement('li');
                    li.textContent = solution;
                    altList.appendChild(li);
                });
                
                altSection.style.display = 'block';
            }

            if (result.task_completed) {
                state.progress[state.currentTopic.slug] = await API.getTopicProgress(state.currentTopic.slug);
                Render.lessonsMenu();

                if (result.lesson_completed) {
                    setTimeout(() => {
                        Utils.showNotification(
                            state.locale === 'ru' ? '🎉 Урок пройден!' : '🎉 Lesson completed!',
                            'success'
                        );
                    }, 500);

                    if (result.next_lesson_unlocked) {
                        setTimeout(() => {
                            Utils.showNotification(
                                state.locale === 'ru' ? '🔓 Следующий урок разблокирован!' : '🔓 Next lesson unlocked!',
                                'info'
                            );
                        }, 1000);
                    }
                } else {
                    // Автоматический переход только если нет альтернативных решений
                    if (!hasAlternativeSolutions) {
                        setTimeout(() => {
                            Render.currentTask(state.currentLesson);
                        }, 1000);
                    }
                }
            }
        } else {
            Utils.showNotification(
                state.locale === 'ru' ? '✗ Неправильно. Попробуйте ещё раз!' : '✗ Incorrect. Try again!',
                'error'
            );

            if (result.show_solution) {
                const solutionSection = document.getElementById('solution-section');
                const solutionCodeElement = document.getElementById('solution-code');
                if (solutionCodeElement) {
                    solutionCodeElement.textContent = result.solution;
                }
                solutionSection.style.display = 'block';
            }

            showHints(result.attempts);
        }

        setTimeout(() => {
            const contentArea = document.querySelector('.content-area');
            if (contentArea) {
                contentArea.scrollTop = contentArea.scrollHeight;
            }
        }, 100);

    } catch (error) {
        Utils.showNotification(
            state.locale === 'ru' ? 'Ошибка проверки команды' : 'Error checking command',
            'error'
        );
        console.error('Error checking command:', error);
    }
}

function addToTerminal(command, output) {
    const terminalOutput = document.getElementById('terminal-output');
    if (command) {
        const commandDiv = document.createElement('div');
        commandDiv.className = 'terminal-command';
        commandDiv.textContent = command;
        terminalOutput.appendChild(commandDiv);
    }
    if (output) {
        const outputDiv = document.createElement('div');
        outputDiv.className = 'terminal-output-text';
        outputDiv.textContent = output;
        terminalOutput.appendChild(outputDiv);
    }
}

function showHints(attemptNumber) {
    const hintsContainer = document.getElementById('task-hints');
    const currentHints = state.currentTask.hints || [];
    
    if (attemptNumber > 0 && attemptNumber <= currentHints.length) {
        const hint = currentHints[attemptNumber - 1];
        const hintDiv = document.createElement('div');
        hintDiv.className = 'hint';
        hintDiv.textContent = `💡 ${Utils.getLocalizedText(hint)}`;
        hintsContainer.appendChild(hintDiv);
    }
}

// Инициализация
async function init() {
    try {
        // Загружаем темы
        state.topics = await API.getTopics();
        
        // Загружаем весь прогресс
        state.progress = await API.getProgress();
        
        // Выбираем тему (из localStorage или первую)
        const savedTopic = localStorage.getItem('currentTopic');
        const topicSlug = savedTopic || state.topics[0]?.slug;
        
        if (topicSlug) {
            await selectTopic(topicSlug);
        }
        
        Render.topicsMenu();
        
        // Устанавливаем обработчики событий
        setupEventListeners();
        
        // Обновляем тексты UI элементов
        Utils.updateUITexts();
        
    } catch (error) {
        console.error('Initialization error:', error);
        Utils.showNotification(
            state.locale === 'ru' ? 'Ошибка загрузки данных' : 'Error loading data',
            'error'
        );
    }
}

// Обработчики событий
function setupEventListeners() {
    // Смена локали
    const localeSelect = document.getElementById('locale-select');
    if (localeSelect) {
        localeSelect.value = state.locale;
        localeSelect.onchange = (e) => {
            state.locale = e.target.value;
            localStorage.setItem('locale', state.locale);
            
            // Обновляем тексты UI элементов
            Utils.updateUITexts();
            
            // Перерисовываем интерфейс
            Render.topicsMenu();
            if (state.currentLesson) {
                Render.lessonContent(state.currentLesson);
                Render.currentTask(state.currentLesson);
            }
        };
    }
    
    // Обновить уроки
    const reloadBtn = document.getElementById('reload-lessons-btn');
    if (reloadBtn) {
        reloadBtn.onclick = async () => {
            try {
                Utils.showNotification(
                    state.locale === 'ru' ? 'Обновление уроков...' : 'Reloading lessons...',
                    'info'
                );
                await API.reloadLessons();
                
                // Перезагружаем текущую тему
                if (state.currentTopic) {
                    await selectTopic(state.currentTopic.slug);
                    Render.lessonsMenu();
                }
                
                Utils.showNotification(
                    state.locale === 'ru' ? '✓ Уроки обновлены' : '✓ Lessons reloaded',
                    'success'
                );
            } catch (error) {
                console.error('Error reloading lessons:', error);
                Utils.showNotification(
                    state.locale === 'ru' ? 'Ошибка обновления' : 'Reload error',
                    'error'
                );
            }
        };
    }
    
    // Сброс текущего урока
    const resetLessonBtn = document.getElementById('reset-lesson-btn');
    if (resetLessonBtn) {
        resetLessonBtn.onclick = async () => {
            if (!state.currentLesson || !state.currentTopic) {
                Utils.showNotification(
                    state.locale === 'ru' ? 'Выберите урок' : 'Select a lesson',
                    'error'
                );
                return;
            }
            
            if (!confirm(state.locale === 'ru' ? 
                `Сбросить прогресс урока "${Utils.getLocalizedText(state.currentLesson.title)}"?` : 
                `Reset progress for lesson "${Utils.getLocalizedText(state.currentLesson.title)}"?`)) {
                return;
            }
            
            try {
                await API.resetLessonProgress(state.currentTopic.slug, state.currentLesson.id);
                state.progress[state.currentTopic.slug] = await API.getTopicProgress(state.currentTopic.slug);
                
                // Перезагружаем урок
                await loadLesson(state.currentLesson.id);
                Render.lessonsMenu();
                
                Utils.showNotification(
                    state.locale === 'ru' ? 'Прогресс урока сброшен' : 'Lesson progress reset',
                    'success'
                );
            } catch (error) {
                console.error('Error resetting lesson:', error);
                Utils.showNotification(
                    state.locale === 'ru' ? 'Ошибка сброса' : 'Reset error',
                    'error'
                );
            }
        };
    }
    
    // Открыть все уроки
    const unlockAllBtn = document.getElementById('unlock-all-btn');
    if (unlockAllBtn) {
        unlockAllBtn.onclick = async () => {
            if (!state.currentTopic) {
                Utils.showNotification(
                    state.locale === 'ru' ? 'Выберите тему' : 'Select a topic',
                    'error'
                );
                return;
            }
            
            if (!confirm(state.locale === 'ru' ? 
                `Открыть все уроки темы "${state.currentTopic.name}"? Прогресс останется, но все уроки станут доступны.` : 
                `Unlock all lessons for topic "${state.currentTopic.name}"? Progress will remain, but all lessons will be accessible.`)) {
                return;
            }
            
            try {
                // Отправляем запрос на разблокировку всех уроков
                const response = await fetch(`/api/topics/${state.currentTopic.slug}/unlock-all`, {
                    method: 'POST'
                });
                
                if (!response.ok) {
                    throw new Error('Failed to unlock lessons');
                }
                
                state.progress[state.currentTopic.slug] = await API.getTopicProgress(state.currentTopic.slug);
                Render.lessonsMenu();
                
                Utils.showNotification(
                    state.locale === 'ru' ? 'Все уроки открыты' : 'All lessons unlocked',
                    'success'
                );
            } catch (error) {
                console.error('Error unlocking lessons:', error);
                Utils.showNotification(
                    state.locale === 'ru' ? 'Ошибка разблокировки' : 'Unlock error',
                    'error'
                );
            }
        };
    }
}

// Обработчик для кнопки "Следующее задание"
document.onclick = (e) => {
    if (e.target && e.target.id === 'next-task-btn') {
        if (state.currentLesson) {
            Render.currentTask(state.currentLesson);
        }
    }
};

// Запуск при загрузке страницы
document.addEventListener('DOMContentLoaded', init);
