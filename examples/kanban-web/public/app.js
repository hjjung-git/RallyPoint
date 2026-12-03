const COLUMNS = ['todo', 'doing', 'done'];

const form = document.getElementById('add-form');
const input = document.getElementById('title');
const errorBox = document.getElementById('error');

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}

function clearError() {
  errorBox.textContent = '';
  errorBox.hidden = true;
}

async function request(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) {
    throw new Error('요청에 실패했습니다 (' + res.status + ')');
  }
  return res.status === 204 ? null : res.json();
}

function makeButton(label, ariaLabel, disabled, onClick, className) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = label;
  btn.setAttribute('aria-label', ariaLabel);
  btn.disabled = disabled;
  if (className) btn.className = className;
  btn.addEventListener('click', onClick);
  return btn;
}

function render(cards) {
  for (const col of COLUMNS) {
    const list = document.getElementById('list-' + col);
    const items = cards.filter((c) => c.column === col);
    document.getElementById('count-' + col).textContent = String(items.length);
    list.replaceChildren();

    if (items.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = '카드가 없습니다';
      list.append(empty);
    }

    const index = COLUMNS.indexOf(col);
    for (const card of items) {
      const li = document.createElement('li');
      li.className = 'card';

      const title = document.createElement('p');
      title.className = 'card-title';
      title.textContent = card.title;

      const actions = document.createElement('div');
      actions.className = 'card-actions';
      actions.append(
        makeButton('←', '이전 열로 이동', index === 0, () => move(card.id, 'prev')),
        makeButton('→', '다음 열로 이동', index === COLUMNS.length - 1, () => move(card.id, 'next')),
        makeButton('삭제', '카드 삭제', false, () => remove(card.id), 'delete')
      );

      li.append(title, actions);
      list.append(li);
    }
  }
}

async function refresh() {
  const cards = await request('/api/cards');
  render(cards);
}

async function run(action) {
  try {
    await action();
    await refresh();
    clearError();
  } catch (err) {
    showError(err.message || '오류가 발생했습니다');
    try { await refresh(); } catch { /* 이미 오류 표시 중 */ }
  }
}

function move(id, direction) {
  return run(() =>
    request('/api/cards/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ direction }),
    })
  );
}

function remove(id) {
  return run(() =>
    request('/api/cards/' + encodeURIComponent(id), { method: 'DELETE' })
  );
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const title = input.value.trim();
  if (!title) return;
  run(async () => {
    await request('/api/cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
    input.value = '';
  });
});

run(async () => {});
