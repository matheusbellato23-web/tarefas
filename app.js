/**
 * App Core State & Event Logic (Backend Integrated)
 */

const AppState = {
  tasks: [],
  currentView: 'dashboard',
  currentYear: new Date().getFullYear(),
  currentMonth: new Date().getMonth(),
  
  // Advanced Calendar States
  calendarMode: 'month', 
  calendarReferenceDate: new Date(),
  activeDrawerDate: null, 
  
  notifiedTasks: new Set(),
  theme: 'dark'
};

// Play synthesized modern reminder beep
function playNotificationSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880.00, ctx.currentTime + 0.12);
    
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
    
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch (e) {
    console.error('AudioContext sound blocked or not supported:', e);
  }
}

// Check deadlines and trigger notifications
function checkDeadlines() {
  const now = new Date().getTime();

  AppState.tasks.forEach(task => {
    if (task.status === 'done') return;
    
    const deadlineTime = new Date(task.deadline).getTime();
    const diffMins = (deadlineTime - now) / 60000;

    if (diffMins > 0 && diffMins <= 15 && !AppState.notifiedTasks.has(task.id)) {
      AppState.notifiedTasks.add(task.id);
      triggerSystemNotification(
        'Lembrete de Tarefa',
        `Sua tarefa "${task.title}" inicia em menos de ${Math.round(diffMins)} minutos!`
      );
      playNotificationSound();
    }
  });
}

function triggerSystemNotification(title, body) {
  if (Notification.permission === 'granted') {
    new Notification(title, { body });
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then(permission => {
      if (permission === 'granted') {
        new Notification(title, { body });
      }
    });
  }
  showToast(body);
}

function showToast(message) {
  let toastContainer = document.getElementById('toast-container');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'toast-container';
    toastContainer.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 1000;
      display: flex;
      flex-direction: column;
      gap: 12px;
    `;
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement('div');
  toast.style.cssText = `
    background-color: var(--bg-secondary);
    color: var(--text-primary);
    border: 1px solid var(--accent);
    padding: 14px 20px;
    border-radius: var(--radius-md);
    box-shadow: var(--shadow);
    font-size: 0.88rem;
    font-weight: 500;
    max-width: 320px;
    animation: slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1);
  `;
  toast.innerText = message;
  
  if (!document.getElementById('toast-keyframes')) {
    const style = document.createElement('style');
    style.id = 'toast-keyframes';
    style.innerHTML = `@keyframes slideIn { from { transform: translateY(50px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }`;
    document.head.appendChild(style);
  }

  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s';
    setTimeout(() => toast.remove(), 300);
  }, 5000);
}

// REST Backend Calls
async function loadTasks() {
  try {
    const res = await fetch('/api/tasks');
    AppState.tasks = await res.json();
    refreshView();
  } catch (e) {
    console.error('Failed to load tasks from database API:', e);
  }
}

// Route & view switcher
function setView(viewName) {
  AppState.currentView = viewName;
  
  document.querySelectorAll('.view-panel').forEach(p => p.classList.remove('active'));
  document.getElementById(`view-${viewName}`).classList.add('active');

  document.querySelectorAll('.nav-item').forEach(item => {
    if (item.dataset.view === viewName) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  const titles = {
    dashboard: 'Painel Geral',
    list: 'Tarefas Cadastradas',
    board: 'Quadro Kanban',
    calendar: 'Minha Agenda'
  };
  document.getElementById('view-title').innerText = titles[viewName] || 'Gestor de Tarefas';

  closePopover();
  closeDayDrawer();
  refreshView();
}

function refreshView() {
  const filterPriority = document.getElementById('filter-priority').value;
  const filterCategory = document.getElementById('filter-category').value;
  const searchQuery = document.getElementById('search-tasks').value.toLowerCase();

  const filteredTasks = AppState.tasks.filter(task => {
    const matchesPriority = filterPriority === 'all' || task.priority === filterPriority;
    const matchesCategory = filterCategory === 'all' || task.category === filterCategory;
    
    const taskTitle = task.title ? task.title.toLowerCase() : '';
    const taskDesc = task.description ? task.description.toLowerCase() : '';
    const matchesSearch = taskTitle.includes(searchQuery) || taskDesc.includes(searchQuery);
    
    return matchesPriority && matchesCategory && matchesSearch;
  });

  if (AppState.currentView === 'dashboard') {
    Components.renderDashboard(AppState.tasks);
  } else if (AppState.currentView === 'list') {
    Components.renderTaskList(filteredTasks, openTaskModal, deleteTask, updateTaskStatus);
  } else if (AppState.currentView === 'board') {
    Components.renderKanban(AppState.tasks, openTaskPopover, () => {}, () => {}, updateTaskStatus);
  } else if (AppState.currentView === 'calendar') {
    Components.renderCalendar(
      AppState.tasks,
      AppState.currentYear,
      AppState.currentMonth,
      AppState.calendarMode,
      AppState.calendarReferenceDate,
      openTaskPopover,
      openDayDrawer
    );
    
    if (AppState.activeDrawerDate) {
      Components.renderDayDrawer(
        AppState.activeDrawerDate,
        AppState.tasks,
        updateTaskStatus,
        openTaskModal,
        deleteTask
      );
    }
  }
}

// Recurrence logic helper
async function handleRecurrence(task) {
  if (task.recurrence === 'none') return;

  const nextDate = new Date(task.deadline);
  switch (task.recurrence) {
    case 'daily':
      nextDate.setDate(nextDate.getDate() + 1);
      break;
    case 'weekly':
      nextDate.setDate(nextDate.getDate() + 7);
      break;
    case 'monthly':
      nextDate.setMonth(nextDate.getMonth() + 1);
      break;
    case 'yearly':
      nextDate.setFullYear(nextDate.getFullYear() + 1);
      break;
  }

  const timezoneOffset = nextDate.getTimezoneOffset() * 60000;
  const localISO = new Date(nextDate.getTime() - timezoneOffset).toISOString().slice(0, 16);

  const repeatedTask = {
    ...task,
    id: 'task-' + Date.now(),
    deadline: localISO,
    status: 'todo'
  };

  try {
    await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(repeatedTask)
    });
  } catch (e) {
    console.error('Failed to create recurring task instance:', e);
  }
  
  // Disable recurrence on completed past instance
  task.recurrence = 'none';
  try {
    await fetch(`/api/tasks/${task.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(task)
    });
  } catch (e) {
    console.error('Failed to clear recurrence on completed task:', e);
  }
}

async function updateTaskStatus(taskId, newStatus) {
  const task = AppState.tasks.find(t => t.id === taskId);
  if (task) {
    task.status = newStatus;
    
    try {
      await fetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(task)
      });
      
      if (newStatus === 'done') {
        await handleRecurrence(task);
      }
      
      await loadTasks();
    } catch (e) {
      console.error('Failed to update task status:', e);
    }
  }
}

async function saveTaskFromForm(e) {
  e.preventDefault();
  
  const taskId = document.getElementById('task-id').value;
  const title = document.getElementById('task-title').value;
  const description = document.getElementById('task-description').value;
  const category = document.getElementById('task-category').value;
  const priority = document.getElementById('task-priority').value;
  const deadline = document.getElementById('task-deadline').value;
  const duration = parseInt(document.getElementById('task-duration').value) || 60;
  const recurrence = document.getElementById('task-recurrence').value;
  const status = document.getElementById('task-status').value;

  const payload = { title, description, category, priority, deadline, duration, recurrence, status };

  try {
    if (taskId) {
      await fetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } else {
      const newTask = {
        id: 'task-' + Date.now(),
        ...payload
      };
      await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTask)
      });
    }

    closeTaskModal();
    await loadTasks();
  } catch (e) {
    console.error('Failed to save task to database API:', e);
  }
}

async function deleteTask(taskId) {
  try {
    await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
    closePopover();
    await loadTasks();
  } catch (e) {
    console.error('Failed to delete task:', e);
  }
}

// Modal handling
function openTaskModal(task = null) {
  const modal = document.getElementById('task-modal');
  const titleEl = document.getElementById('modal-task-title');
  const form = document.getElementById('task-form');
  
  form.reset();
  closePopover();
  
  if (task && task.id) {
    titleEl.innerText = 'Editar Tarefa';
    document.getElementById('task-id').value = task.id;
    document.getElementById('task-title').value = task.title;
    document.getElementById('task-description').value = task.description;
    document.getElementById('task-category').value = task.category;
    document.getElementById('task-priority').value = task.priority;
    document.getElementById('task-deadline').value = task.deadline;
    document.getElementById('task-duration').value = task.duration || 60;
    document.getElementById('task-recurrence').value = task.recurrence || 'none';
    document.getElementById('task-status').value = task.status;
  } else {
    titleEl.innerText = 'Nova Tarefa';
    document.getElementById('task-id').value = '';
    
    const defaultDate = task && task.deadline ? new Date(task.deadline) : new Date(Date.now() + 3600000);
    const timezoneOffset = defaultDate.getTimezoneOffset() * 60000;
    const localISODate = new Date(defaultDate.getTime() - timezoneOffset).toISOString().slice(0, 16);
    document.getElementById('task-deadline').value = localISODate;
    document.getElementById('task-duration').value = 60;
    document.getElementById('task-recurrence').value = 'none';
  }
  
  modal.classList.add('active');
}

function closeTaskModal() {
  document.getElementById('task-modal').classList.remove('active');
}

// Detail popover
function openTaskPopover(task, event) {
  const popover = document.getElementById('popover-detail');
  const title = document.getElementById('popover-title');
  const body = document.getElementById('popover-body');
  const meta = document.getElementById('popover-meta');
  
  title.innerText = task.title;
  body.innerText = task.description || 'Sem descrição cadastrada.';
  
  const recMap = { none: 'Não repete', daily: 'Diariamente', weekly: 'Semanalmente', monthly: 'Mensalmente', yearly: 'Anualmente' };
  const prioMap = { low: 'Baixa', medium: 'Média', high: 'Alta' };
  const dStr = new Date(task.deadline).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  
  meta.innerHTML = `
    <strong>Início:</strong> ${dStr}<br>
    <strong>Duração:</strong> ${task.duration || 60} minutos<br>
    <strong>Recorrência:</strong> ${recMap[task.recurrence]}<br>
    <strong>Prioridade:</strong> ${prioMap[task.priority]}
  `;

  document.getElementById('popover-edit-btn').onclick = () => {
    openTaskModal(task);
  };
  document.getElementById('popover-close-btn').onclick = closePopover;

  const rect = event.currentTarget.getBoundingClientRect();
  popover.style.top = `${Math.min(window.innerHeight - 200, rect.bottom + window.scrollY + 8)}px`;
  popover.style.left = `${Math.min(window.innerWidth - 300, rect.left + window.scrollX)}px`;
  
  popover.classList.add('active');
}

function closePopover() {
  document.getElementById('popover-detail').classList.remove('active');
}

// Right panel Drawer controller
function openDayDrawer(dateString) {
  AppState.activeDrawerDate = dateString;
  Components.renderDayDrawer(
    dateString,
    AppState.tasks,
    updateTaskStatus,
    openTaskModal,
    deleteTask
  );
  document.getElementById('day-drawer').classList.add('active');
}

function closeDayDrawer() {
  AppState.activeDrawerDate = null;
  const drawer = document.getElementById('day-drawer');
  if (drawer) drawer.classList.remove('active');
}

// Event Listeners setup
document.addEventListener('DOMContentLoaded', () => {
  loadTasks();
  
  // Navigation
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      setView(item.dataset.view);
    });
  });

  // Modal actions
  document.getElementById('new-task-btn').addEventListener('click', () => openTaskModal());
  document.getElementById('close-modal-btn').addEventListener('click', closeTaskModal);
  document.getElementById('cancel-task-btn').addEventListener('click', closeTaskModal);
  document.getElementById('task-form').addEventListener('submit', saveTaskFromForm);

  // Day drawer actions
  document.getElementById('close-drawer-btn').addEventListener('click', closeDayDrawer);
  document.getElementById('drawer-add-task-btn').addEventListener('click', () => {
    if (AppState.activeDrawerDate) {
      openTaskModal({ deadline: `${AppState.activeDrawerDate}T12:00` });
    }
  });

  // Filters change
  document.getElementById('filter-priority').addEventListener('change', refreshView);
  document.getElementById('filter-category').addEventListener('change', refreshView);
  document.getElementById('search-tasks').addEventListener('input', refreshView);

  // Calendar prev/next offsets
  document.getElementById('calendar-prev-btn').addEventListener('click', () => {
    if (AppState.calendarMode === 'month') {
      if (AppState.currentMonth === 0) {
        AppState.currentMonth = 11;
        AppState.currentYear--;
      } else {
        AppState.currentMonth--;
      }
    } else if (AppState.calendarMode === 'week') {
      AppState.calendarReferenceDate.setDate(AppState.calendarReferenceDate.getDate() - 7);
    } else {
      AppState.calendarReferenceDate.setDate(AppState.calendarReferenceDate.getDate() - 1);
    }
    closePopover();
    closeDayDrawer();
    refreshView();
  });

  document.getElementById('calendar-next-btn').addEventListener('click', () => {
    if (AppState.calendarMode === 'month') {
      if (AppState.currentMonth === 11) {
        AppState.currentMonth = 0;
        AppState.currentYear++;
      } else {
        AppState.currentMonth++;
      }
    } else if (AppState.calendarMode === 'week') {
      AppState.calendarReferenceDate.setDate(AppState.calendarReferenceDate.getDate() + 7);
    } else {
      AppState.calendarReferenceDate.setDate(AppState.calendarReferenceDate.getDate() + 1);
    }
    closePopover();
    closeDayDrawer();
    refreshView();
  });

  // Calendar Mode segmented controls
  document.querySelectorAll('#calendar-mode-toggle button').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('#calendar-mode-toggle button').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      AppState.calendarMode = e.target.dataset.mode;
      closePopover();
      closeDayDrawer();
      refreshView();
    });
  });

  // Theme Toggle
  const themeToggle = document.getElementById('theme-toggle');
  const themeIcon = document.getElementById('theme-icon');
  
  const savedTheme = localStorage.getItem('gestor_theme') || 'dark';
  AppState.theme = savedTheme;
  document.documentElement.setAttribute('data-theme', savedTheme);
  themeIcon.innerText = savedTheme === 'dark' ? '🌙' : '☀️';
  themeToggle.innerHTML = savedTheme === 'dark' ? '🌙 Tema Escuro' : '☀️ Tema Claro';

  themeToggle.addEventListener('click', () => {
    AppState.theme = AppState.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', AppState.theme);
    localStorage.setItem('gestor_theme', AppState.theme);
    themeIcon.innerText = AppState.theme === 'dark' ? '🌙' : '☀️';
    themeToggle.innerHTML = AppState.theme === 'dark' ? '🌙 Tema Escuro' : '☀️ Tema Claro';
    refreshView();
  });

  // Request browser Notification API permissions
  if (Notification.permission === 'default') {
    Notification.requestPermission();
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDayDrawer();
      closePopover();
      closeTaskModal();
    }
  });

  // Start deadline loop daemon
  setInterval(checkDeadlines, 30000);
  checkDeadlines();
});
