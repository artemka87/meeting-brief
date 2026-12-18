const text = document.querySelector('#transcript');
const count = document.querySelector('#count');
const submit = document.querySelector('#submitButton');
const validation = document.querySelector('#validation');
const empty = document.querySelector('#emptyResult');
const loading = document.querySelector('#loading');
const result = document.querySelector('#result');
const demoMode = document.querySelector('#demoMode');
const demo = 'Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму. На следующей неделе обсудим результаты тестирования.';
text.value = localStorage.getItem('brief-transcript') || '';
updateCount();
text.addEventListener('input', () => { localStorage.setItem('brief-transcript', text.value); updateCount(); });
function updateCount() { count.textContent = `${text.value.length.toLocaleString('ru-RU')} / 30 000`; }
function show(element) { element.hidden = false; element.style.display = ''; }
function hide(element) { element.hidden = true; element.style.display = 'none'; }
document.querySelector('#demoButton').onclick = () => { text.value = demo; localStorage.setItem('brief-transcript', demo); updateCount(); text.focus(); };
submit.onclick = async () => {
  const transcript = text.value.trim(); validation.textContent = '';
  if (!transcript) { validation.textContent = 'Вставьте текст встречи, чтобы начать обработку.'; text.focus(); return; }
  hide(empty); hide(result); show(loading); submit.disabled = true; submit.textContent = 'Обрабатываю…';
  const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch('/api/summarize', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({transcript,demo:demoMode.checked}), signal:controller.signal });
    const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Не удалось обработать встречу.');
    document.querySelector('#summaryText').textContent = data.summary; const tasks = Array.isArray(data.tasks) ? data.tasks : [];
    document.querySelector('#taskTotal').textContent = tasks.length ? `${tasks.length} ${plural(tasks.length)}` : 'без задач';
    document.querySelector('#taskList').innerHTML = tasks.length ? tasks.map(task => `<article class="task"><div class="task-title">${escapeHtml(task.task)}</div><div class="task-meta">${task.owner ? `Ответственный: <b>${escapeHtml(task.owner)}</b>` : 'Ответственный не указан'}${task.deadline ? ` · Срок: <b>${escapeHtml(task.deadline)}</b>` : ''}</div></article>`).join('') : '<p class="no-tasks">На встрече не обсуждали конкретные задачи.</p>';
    hide(loading); show(result);
  } catch (error) { hide(loading); show(empty); validation.textContent = error.name === 'AbortError' ? 'Ответ сервера занимает слишком много времени. Попробуйте ещё раз.' : error.message; }
  finally { clearTimeout(timeout); submit.disabled = false; submit.innerHTML = 'Собрать итоги <b>↗</b>'; }
};
function plural(n) { return n === 1 ? 'задача' : n > 1 && n < 5 ? 'задачи' : 'задач'; }
function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char])); }
document.querySelector('#resetButton').onclick = () => { hide(result); show(empty); text.focus(); };
