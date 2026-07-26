/**
 * UI Components Renderer
 */

const Components = {
  // Render task list in List view
  renderTaskList(tasks, onEdit, onDelete, onStatusChange) {
    const tbody = document.getElementById('task-list-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (tasks.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); font-size: 0.85rem;">Nenhuma tarefa encontrada.</td></tr>`;
      return;
    }

    tasks.forEach(task => {
      const tr = document.createElement('tr');
      
      const priorityLabels = { low: 'Baixa', medium: 'Média', high: 'Alta' };
      const priorityColors = { low: 'var(--success)', medium: 'var(--warning)', high: 'var(--danger)' };
      
      tr.innerHTML = `
        <td style="font-weight: 600;">${task.title}</td>
        <td><span class="task-tag">${task.category}</span></td>
        <td style="color: ${priorityColors[task.priority]}; font-weight: 600;">${priorityLabels[task.priority]}</td>
        <td>${new Date(task.deadline).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</td>
        <td>
          <select class="form-control status-select" data-id="${task.id}" style="padding: 4px 8px; font-size: 0.8rem; width: auto;">
            <option value="todo" ${task.status === 'todo' ? 'selected' : ''}>A Fazer</option>
            <option value="in-progress" ${task.status === 'in-progress' ? 'selected' : ''}>Em Progresso</option>
            <option value="review" ${task.status === 'review' ? 'selected' : ''}>Revisão</option>
            <option value="done" ${task.status === 'done' ? 'selected' : ''}>Concluído</option>
          </select>
        </td>
        <td>
          <div style="display: flex; gap: 6px;">
            <button class="btn btn-secondary btn-edit" data-id="${task.id}" style="padding: 4px 8px; font-size: 0.78rem;">Editar</button>
            <button class="btn btn-secondary btn-delete" data-id="${task.id}" style="padding: 4px 8px; font-size: 0.78rem; color: var(--danger); border-color: rgba(255, 69, 58, 0.2);">Excluir</button>
          </div>
        </td>
      `;

      tr.querySelector('.status-select').addEventListener('change', (e) => {
        onStatusChange(task.id, e.target.value);
      });

      tr.querySelector('.btn-edit').addEventListener('click', () => {
        onEdit(task);
      });

      tr.querySelector('.btn-delete').addEventListener('click', () => {
        if (confirm('Deseja realmente excluir esta tarefa?')) {
          onDelete(task.id);
        }
      });

      tbody.appendChild(tr);
    });
  },

  // Render Kanban cards
  renderKanban(tasks, onCardClick, onDragStart, onDragOver, onDrop) {
    const columns = {
      todo: document.getElementById('todo-cards'),
      'in-progress': document.getElementById('in-progress-cards'),
      review: document.getElementById('review-cards'),
      done: document.getElementById('done-cards')
    };

    Object.values(columns).forEach(col => {
      if (col) col.innerHTML = '';
    });

    tasks.forEach(task => {
      const col = columns[task.status];
      if (!col) return;

      const card = document.createElement('div');
      card.className = 'task-card';
      card.draggable = true;
      card.dataset.id = task.id;

      const priorityColors = { low: 'var(--success)', medium: 'var(--warning)', high: 'var(--danger)' };

      card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span class="task-tag" style="font-size: 0.68rem;">${task.category}</span>
          <span style="width: 8px; height: 8px; border-radius: 50%; background-color: ${priorityColors[task.priority]};"></span>
        </div>
        <h4 class="task-card-title">${task.title}</h4>
        <p class="task-card-desc">${task.description || 'Sem descrição.'}</p>
        <div class="task-card-footer">
          <span style="color: var(--text-muted); font-size: 0.68rem;">
            ${new Date(task.deadline).toLocaleDateString('pt-BR', { month: 'short', day: 'numeric' })}
          </span>
          <span style="color: var(--text-muted); font-size: 0.68rem;">${task.duration || 60}m</span>
        </div>
      `;

      card.addEventListener('click', (e) => {
        onCardClick(task, e);
      });

      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', task.id);
        card.style.opacity = '0.5';
      });

      card.addEventListener('dragend', () => {
        card.style.opacity = '1';
      });

      col.appendChild(card);
    });

    Object.keys(columns).forEach(status => {
      const badge = document.getElementById(`${status}-badge`);
      if (badge) {
        badge.innerText = tasks.filter(t => t.status === status).length;
      }
    });

    // Setup drag drop events on columns
    document.querySelectorAll('.board-column').forEach(col => {
      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        col.style.borderColor = 'var(--accent)';
      });

      col.addEventListener('dragleave', () => {
        col.style.borderColor = 'var(--border)';
      });

      col.addEventListener('drop', (e) => {
        e.preventDefault();
        col.style.borderColor = 'var(--border)';
        const taskId = e.dataTransfer.getData('text/plain');
        const newStatus = col.dataset.status;
        onDrop(taskId, newStatus);
      });
    });
  },

  // Advanced Calendar Renderer
  renderCalendar(tasks, currentYear, currentMonth, calendarMode, referenceDate, onEventClick, onDayClick) {
    const grid = document.getElementById('calendar-grid');
    const monthYearTitle = document.getElementById('calendar-month-year');
    const monthContainer = document.getElementById('calendar-month-container');
    const timelineContainer = document.getElementById('calendar-timeline-container');
    
    if (!grid || !monthYearTitle) return;

    const monthNames = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];

    if (calendarMode === 'month') {
      monthContainer.style.display = 'block';
      timelineContainer.style.display = 'none';
      grid.innerHTML = '';
      
      monthYearTitle.innerText = `${monthNames[currentMonth]} ${currentYear}`;

      const daysOfWeek = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
      daysOfWeek.forEach(day => {
        const header = document.createElement('div');
        header.className = 'calendar-day-label';
        header.style.textAlign = 'center';
        header.style.fontWeight = '600';
        header.style.padding = '8px 0';
        header.innerText = day;
        grid.appendChild(header);
      });

      const firstDay = new Date(currentYear, currentMonth, 1).getDay();
      const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

      for (let i = 0; i < firstDay; i++) {
        const emptyCell = document.createElement('div');
        emptyCell.className = 'month-day-cell empty';
        emptyCell.style.opacity = '0.3';
        grid.appendChild(emptyCell);
      }

      const today = new Date();
      for (let day = 1; day <= daysInMonth; day++) {
        const dayCell = document.createElement('div');
        dayCell.className = 'month-day-cell';
        
        const isToday = today.getDate() === day && today.getMonth() === currentMonth && today.getFullYear() === currentYear;
        if (isToday) dayCell.classList.add('today');

        dayCell.innerHTML = `<div class="month-day-num">${day}</div>`;

        const dateString = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayTasks = tasks.filter(task => task.deadline.split('T')[0] === dateString);

        dayTasks.forEach(task => {
          const eventEl = document.createElement('div');
          eventEl.className = 'month-event';
          
          const textColors = { low: 'var(--success)', medium: 'var(--warning)', high: 'var(--danger)' };
          const bgColors = { low: 'rgba(48, 209, 88, 0.15)', medium: 'rgba(255, 214, 10, 0.15)', high: 'rgba(255, 69, 58, 0.15)' };
          
          eventEl.style.backgroundColor = bgColors[task.priority];
          eventEl.style.color = textColors[task.priority];
          eventEl.style.borderLeftColor = textColors[task.priority];
          
          const time = task.deadline.split('T')[1] || '';
          eventEl.innerText = `${time ? time.slice(0, 5) + ' ' : ''}${task.title}`;

          eventEl.addEventListener('click', (e) => {
            e.stopPropagation();
            onEventClick(task, e);
          });
          dayCell.appendChild(eventEl);
        });

        dayCell.addEventListener('click', () => {
          onDayClick(dateString);
        });

        grid.appendChild(dayCell);
      }
    } else {
      monthContainer.style.display = 'none';
      timelineContainer.style.display = 'block';

      const colsHeader = document.getElementById('timeline-cols-header');
      const colsBody = document.getElementById('timeline-cols-body');
      const hoursAxis = document.getElementById('timeline-hours-axis');
      const gridLines = document.getElementById('timeline-grid-lines');

      colsHeader.innerHTML = '';
      colsBody.innerHTML = '';
      hoursAxis.innerHTML = '';
      gridLines.innerHTML = '';

      for (let h = 0; h < 24; h++) {
        const hourStr = `${String(h).padStart(2, '0')}:00`;
        const hourLabel = document.createElement('div');
        hourLabel.className = 'timeline-hour-label';
        hourLabel.innerText = hourStr;
        hoursAxis.appendChild(hourLabel);

        const line = document.createElement('div');
        line.className = 'timeline-grid-line';
        gridLines.appendChild(line);
      }

      let activeDates = [];
      if (calendarMode === 'week') {
        monthYearTitle.innerText = `${monthNames[referenceDate.getMonth()]} ${referenceDate.getFullYear()}`;
        
        const refDate = new Date(referenceDate);
        const dayOfWeek = refDate.getDay();
        const diff = refDate.getDate() - dayOfWeek;
        const sunday = new Date(refDate.setDate(diff));

        for (let i = 0; i < 7; i++) {
          const d = new Date(sunday);
          d.setDate(sunday.getDate() + i);
          activeDates.push(d);
        }
      } else {
        monthYearTitle.innerText = `${referenceDate.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}`;
        activeDates.push(new Date(referenceDate));
      }

      activeDates.forEach(date => {
        const dateStr = date.toISOString().split('T')[0];
        const dayLabel = date.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' });
        
        const headerCell = document.createElement('div');
        headerCell.className = 'timeline-column-header-cell';
        headerCell.innerText = dayLabel;
        colsHeader.appendChild(headerCell);

        const column = document.createElement('div');
        column.className = 'timeline-column';
        column.dataset.date = dateStr;

        const dayTasks = tasks.filter(task => task.deadline.split('T')[0] === dateStr);

        dayTasks.forEach(task => {
          const card = document.createElement('div');
          card.className = 'timeline-event-card';
          
          const textColors = { low: 'var(--success)', medium: 'var(--warning)', high: 'var(--danger)' };
          const bgColors = { low: 'rgba(48, 209, 88, 0.15)', medium: 'rgba(255, 214, 10, 0.15)', high: 'rgba(255, 69, 58, 0.15)' };
          
          card.style.backgroundColor = bgColors[task.priority];
          card.style.color = 'var(--text-primary)';
          card.style.borderLeftColor = textColors[task.priority];

          const timeParts = (task.deadline.split('T')[1] || '12:00').split(':');
          const hours = parseInt(timeParts[0]);
          const minutes = parseInt(timeParts[1]);
          
          const topPosition = (hours + minutes / 60) * 60;
          const height = Math.max(30, parseInt(task.duration || 60));

          card.style.top = `${topPosition}px`;
          card.style.height = `${height}px`;

          const timeFormatted = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
          card.innerHTML = `
            <span class="timeline-event-title">${task.title}</span>
            <span class="timeline-event-time">${timeFormatted} (${task.duration || 60}m)</span>
          `;

          card.addEventListener('click', (e) => {
            e.stopPropagation();
            onEventClick(task, e);
          });

          column.appendChild(card);
        });

        column.addEventListener('click', (e) => {
          if (e.target === column) {
            const rect = column.getBoundingClientRect();
            const clickY = e.clientY - rect.top;
            const hourClicked = Math.floor(clickY / 60);
            const timeVal = `${String(hourClicked).padStart(2, '0')}:00`;
            onDayClick(`${dateStr}T${timeVal}`);
          }
        });

        colsBody.appendChild(column);
      });
    }
  },

  // Render Day Detail Drawer Content (iCloud style Day inspector)
  renderDayDrawer(dateString, tasks, onToggleStatus, onEditTask, onDeleteTask) {
    const titleEl = document.getElementById('drawer-date-title');
    const listEl = document.getElementById('drawer-tasks-list');
    if (!titleEl || !listEl) return;

    // Set header date
    const parsedDate = new Date(dateString + 'T12:00');
    titleEl.innerText = parsedDate.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

    // Filter tasks for this day
    const dayTasks = tasks.filter(task => task.deadline.split('T')[0] === dateString);
    listEl.innerHTML = '';

    if (dayTasks.length === 0) {
      listEl.innerHTML = `<div style="text-align: center; color: var(--text-muted); font-size: 0.88rem; padding: 40px 0;">Sem tarefas para este dia.</div>`;
      return;
    }

    dayTasks.forEach(task => {
      const item = document.createElement('div');
      item.className = 'drawer-task-item';
      
      const isCompleted = task.status === 'done';
      const textStyle = isCompleted ? 'text-decoration: line-through; opacity: 0.6;' : '';
      const priorityColors = { low: 'var(--success)', medium: 'var(--warning)', high: 'var(--danger)' };

      item.innerHTML = `
        <input type="checkbox" class="drawer-task-checkbox" ${isCompleted ? 'checked' : ''}>
        <div class="drawer-task-info">
          <div class="drawer-task-title" style="${textStyle}">${task.title}</div>
          <div class="drawer-task-time">
            <span style="display:inline-block; width:6px; height:6px; border-radius:50%; background-color:${priorityColors[task.priority]}; margin-right:4px;"></span>
            ${task.deadline.split('T')[1]} (${task.duration}m)
          </div>
        </div>
        <div class="drawer-task-actions">
          <button class="drawer-action-btn btn-edit" title="Editar">✏️</button>
          <button class="drawer-action-btn btn-delete" title="Excluir">🗑️</button>
        </div>
      `;

      // Checkbox status toggle
      item.querySelector('.drawer-task-checkbox').addEventListener('change', (e) => {
        onToggleStatus(task.id, e.target.checked ? 'done' : 'todo');
      });

      // Edit task
      item.querySelector('.btn-edit').addEventListener('click', () => {
        onEditTask(task);
      });

      // Delete task
      item.querySelector('.btn-delete').addEventListener('click', () => {
        if (confirm('Deseja excluir esta tarefa?')) {
          onDeleteTask(task.id);
        }
      });

      listEl.appendChild(item);
    });
  },

  // Render dashboard statistics & chart
  renderDashboard(tasks) {
    const total = tasks.length;
    const completed = tasks.filter(t => t.status === 'done').length;
    const pending = total - completed;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    document.getElementById('dash-pending-count').innerText = pending;
    document.getElementById('dash-completed-count').innerText = completed;
    document.getElementById('dash-completion-rate').innerText = `${completionRate}%`;

    // Render bar charts for categories
    const categoryChart = document.getElementById('category-chart');
    if (categoryChart) {
      categoryChart.innerHTML = '';
      
      const categories = {};
      tasks.forEach(t => {
        categories[t.category] = (categories[t.category] || 0) + 1;
      });

      const maxVal = Math.max(...Object.values(categories), 1);

      Object.entries(categories).forEach(([name, count]) => {
        const heightPct = Math.round((count / maxVal) * 80) + 10;
        const barWrapper = document.createElement('div');
        barWrapper.className = 'chart-bar-wrapper';
        barWrapper.innerHTML = `
          <div class="chart-bar" style="height: ${heightPct}%" data-value="${count}"></div>
          <span class="chart-label">${name}</span>
        `;
        categoryChart.appendChild(barWrapper);
      });

      if (Object.keys(categories).length === 0) {
        categoryChart.innerHTML = `<span style="color: var(--text-muted); align-self: center; margin-bottom: 20px;">Sem dados</span>`;
      }
    }

    // Render priority chart
    const priorityPie = document.getElementById('priority-pie');
    if (priorityPie) {
      const high = tasks.filter(t => t.priority === 'high').length;
      const medium = tasks.filter(t => t.priority === 'medium').length;
      const low = tasks.filter(t => t.priority === 'low').length;
      const totalP = high + medium + low || 1;

      const p1 = Math.round((high / totalP) * 100);
      const p2 = Math.round((medium / totalP) * 100);
      
      priorityPie.style.background = `conic-gradient(
        var(--danger) 0% ${p1}%,
        var(--warning) ${p1}% ${p1 + p2}%,
        var(--success) ${p1 + p2}% 100%
      )`;
    }
  }
};
