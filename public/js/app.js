(() => {
  const tg = window.Telegram && window.Telegram.WebApp;
  const initData = tg ? tg.initData : '';
  const $ = (id) => document.getElementById(id);
  const state = {user:null,tasks:[],view:'home'};
  const labels = {new:'Новое',in_progress:'В процессе',done:'Выполнено'};
  const priorities = {low:'Низкий',medium:'Средний',high:'Высокий'};
  const rank = {high:0,medium:1,low:2};
  if (tg) { tg.ready(); tg.expand(); tg.setHeaderColor('#101116'); tg.setBackgroundColor('#101116'); }

  async function api(url,options) {
    options = options || {};
    const headers = Object.assign({'x-telegram-init-data':initData},options.headers || {});
    if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const response = await fetch(url,Object.assign({},options,{headers}));
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Ошибка запроса');
    return data;
  }
  function esc(value) {
    return String(value || '').replace(/[&<>"']/g,(c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function notify(message) {
    $('toast').textContent = message;
    $('toast').classList.add('show');
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => $('toast').classList.remove('show'),2500);
  }
  function dateText(value) {
    if (!value) return 'Без срока';
    return new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric'}).format(new Date(value+'T12:00:00'));
  }
  function late(task) {
    return task.status !== 'done' && task.due_date && task.due_date < new Date().toISOString().slice(0,10);
  }
  function card(task) {
    const links = (task.task_links || []).map((link) => '<a class="pill" target="_blank" rel="noopener noreferrer" href="' + esc(link.url) + '">' + esc(link.title || 'Материал') + ' ↗</a>').join('');
    const files = (task.task_attachments || []).map((file) => '<button class="pill file-btn" data-file="' + file.id + '">' + esc(file.file_name) + ' ↓</button>').join('');
    return '<article class="task-card"><div><div class="task-title">' + esc(task.title) + '</div><div class="task-desc">' + esc(task.description || 'Без описания') + '</div><div class="meta"><span class="pill ' + task.priority + '">' + priorities[task.priority] + '</span><span class="pill ' + (task.status === 'done' ? 'done' : '') + '">' + labels[task.status] + '</span><span class="pill ' + (late(task) ? 'late' : '') + '">◷ ' + dateText(task.due_date) + (late(task) ? ' · просрочено' : '') + '</span>' + links + files + '</div></div><div class="task-actions"><button class="icon-btn" data-edit="' + task.id + '" aria-label="Изменить">✎</button><button class="icon-btn" data-delete="' + task.id + '" aria-label="Удалить">×</button></div></article>';
  }
  function render() {
    const active = state.tasks.filter(t => t.status !== 'done');
    const today = new Date(); today.setHours(0,0,0,0);
    $('active-count').textContent = active.length;
    $('soon-count').textContent = active.filter(t => t.due_date && !late(t) && (new Date(t.due_date+'T12:00:00')-today)/86400000 <= 7).length;
    $('late-count').textContent = active.filter(late).length;
    $('done-count').textContent = state.tasks.filter(t => t.status === 'done').length;
    const ordered = state.tasks.slice().sort((a,b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'));
    $('home-list').innerHTML = ordered.filter(t => t.status !== 'done').slice(0,5).map(card).join('') || '<div class="empty"><b>Пока нет активных заданий</b>Добавь первое задание — оно появится здесь.</div>';
    const query = $('search').value.trim().toLowerCase();
    const filter = $('filter').value;
    const sort = $('sort').value;
    let list = state.tasks.filter(t => (t.title+' '+t.description+' '+t.notes).toLowerCase().includes(query));
    if (filter === 'late') list = list.filter(late);
    else if (filter !== 'all') list = list.filter(t => t.status === filter);
    list.sort((a,b) => sort === 'priority' ? rank[a.priority]-rank[b.priority] : sort === 'created' ? b.created_at.localeCompare(a.created_at) : (a.due_date || '9999').localeCompare(b.due_date || '9999'));
    $('all-list').innerHTML = list.map(card).join('') || '<div class="empty"><b>Ничего не найдено</b>Измени фильтр или создай новое задание.</div>';
    $('calendar-list').innerHTML = ordered.filter(t => t.due_date).map(t => {
      const d = new Date(t.due_date+'T12:00:00');
      return '<div class="calendar-item"><div class="calendar-date">' + d.getDate() + '<small>' + new Intl.DateTimeFormat('ru-RU',{month:'short'}).format(d) + '</small></div><div><b>' + esc(t.title) + '</b><div class="task-desc">' + labels[t.status] + ' · ' + priorities[t.priority] + '</div></div></div>';
    }).join('') || '<div class="empty">У заданий пока нет сроков.</div>';
    bindCards();
  }
  function bindCards() {
    document.querySelectorAll('[data-edit]').forEach(btn => btn.onclick = () => openTask(state.tasks.find(t => t.id === btn.dataset.edit)));
    document.querySelectorAll('[data-file]').forEach(btn => btn.onclick = async () => {
      try { const result = await api('/api/attachments/'+btn.dataset.file+'/url'); window.open(result.url,'_blank','noopener'); }
      catch(e) { notify(e.message); }
    });
    document.querySelectorAll('[data-delete]').forEach(btn => btn.onclick = async () => {
      if (!confirm('Удалить задание?')) return;
      try { await api('/api/tasks/'+btn.dataset.delete,{method:'DELETE'}); await loadTasks(); notify('Задание удалено'); }
      catch(e) { notify(e.message); }
    });
  }
  async function loadTasks() { const data = await api('/api/tasks'); state.tasks = data.tasks || []; render(); }
  function setView(view) {
    state.view = view;
    document.querySelectorAll('.view').forEach(el => el.hidden = el.id !== view+'-view');
    document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active',el.dataset.view === view));
    $('page-title').textContent = ({home:'Главная',tasks:'Все задания',calendar:'Календарь'})[view];
  }
  function openTask(task) {
    $('task-form').reset();
    $('task-id').value = task ? task.id : '';
    $('dialog-title').textContent = task ? 'Редактировать задание' : 'Новое задание';
    $('title').value = task ? task.title : '';
    $('description').value = task ? task.description : '';
    $('due').value = task ? (task.due_date || '') : '';
    $('priority').value = task ? task.priority : 'medium';
    $('status').value = task ? task.status : 'new';
    $('notes').value = task ? task.notes : '';
    $('link').value = task && task.task_links && task.task_links[0] ? task.task_links[0].url : '';
    $('task-dialog').showModal();
  }
  async function saveTask(event) {
    event.preventDefault();
    const id = $('task-id').value;
    const body = {title:$('title').value,description:$('description').value,due_date:$('due').value || null,priority:$('priority').value,status:$('status').value,notes:$('notes').value};
    body.links = $('link').value.trim() ? [{title:'Материал',url:$('link').value.trim()}] : [];
    try {
      const saved = await api(id ? '/api/tasks/'+id : '/api/tasks',{method:id ? 'PATCH' : 'POST',body:JSON.stringify(body)});
      const taskId = id || saved.task.id;
      const file = $('attachment').files[0];
      if (file) {
        const form = new FormData();
        form.append('file',file);
        await api('/api/tasks/'+taskId+'/attachments',{method:'POST',body:form});
      }
      $('task-dialog').close(); await loadTasks(); notify(id ? 'Изменения сохранены' : 'Задание создано');
    } catch(e) { notify(e.message); }
  }
  function authError(message) {
    $('auth-state').innerHTML = '<h2>Не удалось открыть кабинет</h2><p>' + esc(message) + '</p><p>Открой Mini App через кнопку в Telegram-боте.</p>';
  }
  document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click',() => setView(btn.dataset.view)));
  document.querySelectorAll('[data-go]').forEach(btn => btn.addEventListener('click',() => setView(btn.dataset.go)));
  $('new-task').onclick = $('new-home').onclick = () => openTask(null);
  $('close').onclick = $('cancel').onclick = () => $('task-dialog').close();
  $('task-form').addEventListener('submit',saveTask);
  $('search').addEventListener('input',render);
  $('filter').addEventListener('change',render);
  $('sort').addEventListener('change',render);

  async function boot() {
    if (!initData) return authError('Telegram не передал данные запуска. Приложение доступно только внутри Telegram Mini App.');
    try {
      const result = await api('/api/auth/me');
      state.user = result.user;
      $('user-name').textContent = state.user.first_name || 'Пользователь';
      $('avatar').textContent = (state.user.first_name || 'T').slice(0,1).toUpperCase();
      $('greeting').textContent = 'Привет, ' + (state.user.first_name || 'добро пожаловать') + '!';
      $('auth-state').hidden = true; $('app-content').hidden = false;
      setView('home'); await loadTasks();
    } catch(e) { authError(e.message); }
  }
  boot();
})();