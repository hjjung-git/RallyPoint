import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server.js';

let dir;
let server;
let base;

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'kanban-api-'));
  server = createApp(join(dir, 'cards.json'));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
});

after(async () => {
  await new Promise((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections?.();
  });
  await rm(dir, { recursive: true, force: true });
});

function json(method, path, body) {
  return fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function createCard(title) {
  const res = await json('POST', '/api/cards', { title });
  assert.equal(res.status, 201);
  return res.json();
}

test('GET /api/cards: 처음에는 빈 배열', async () => {
  const res = await fetch(base + '/api/cards');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  assert.deepEqual(await res.json(), []);
});

test('POST /api/cards: 201과 todo 카드', async () => {
  const res = await json('POST', '/api/cards', { title: '  새 카드 ' });
  assert.equal(res.status, 201);
  const card = await res.json();
  assert.equal(card.title, '새 카드');
  assert.equal(card.column, 'todo');
  assert.ok(card.id);

  const list = await (await fetch(base + '/api/cards')).json();
  assert.ok(list.some((c) => c.id === card.id));
});

test('POST /api/cards: 공백/누락 제목과 잘못된 JSON은 400', async () => {
  for (const body of [{ title: '   ' }, {}, { title: 3 }, null]) {
    const res = await json('POST', '/api/cards', body);
    assert.equal(res.status, 400);
    assert.equal(typeof (await res.json()).error, 'string');
  }
  const res = await fetch(base + '/api/cards', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{not json',
  });
  assert.equal(res.status, 400);
  assert.equal(typeof (await res.json()).error, 'string');
});

test('PATCH /api/cards/:id: next/prev 이동', async () => {
  const card = await createCard('move me');
  let res = await json('PATCH', '/api/cards/' + card.id, { direction: 'next' });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).column, 'doing');

  res = await json('PATCH', '/api/cards/' + card.id, { direction: 'next' });
  assert.equal((await res.json()).column, 'done');

  res = await json('PATCH', '/api/cards/' + card.id, { direction: 'prev' });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).column, 'doing');

  const list = await (await fetch(base + '/api/cards')).json();
  assert.equal(list.find((c) => c.id === card.id).column, 'doing');
});

test('PATCH /api/cards/:id: 경계와 잘못된 direction은 400', async () => {
  const card = await createCard('edge');
  let res = await json('PATCH', '/api/cards/' + card.id, { direction: 'prev' });
  assert.equal(res.status, 400);
  assert.equal(typeof (await res.json()).error, 'string');

  res = await json('PATCH', '/api/cards/' + card.id, { direction: 'sideways' });
  assert.equal(res.status, 400);

  res = await json('PATCH', '/api/cards/' + card.id, {});
  assert.equal(res.status, 400);

  await json('PATCH', '/api/cards/' + card.id, { direction: 'next' });
  await json('PATCH', '/api/cards/' + card.id, { direction: 'next' });
  res = await json('PATCH', '/api/cards/' + card.id, { direction: 'next' });
  assert.equal(res.status, 400);
});

test('PATCH /api/cards/:id: 없는 id는 404', async () => {
  const res = await json('PATCH', '/api/cards/does-not-exist', { direction: 'next' });
  assert.equal(res.status, 404);
  assert.equal(typeof (await res.json()).error, 'string');
});

test('DELETE /api/cards/:id: 204 후 목록에서 사라짐', async () => {
  const card = await createCard('delete me');
  const res = await fetch(base + '/api/cards/' + card.id, { method: 'DELETE' });
  assert.equal(res.status, 204);
  const list = await (await fetch(base + '/api/cards')).json();
  assert.ok(!list.some((c) => c.id === card.id));
});

test('DELETE /api/cards/:id: 없는 id는 404', async () => {
  const res = await fetch(base + '/api/cards/does-not-exist', { method: 'DELETE' });
  assert.equal(res.status, 404);
  assert.equal(typeof (await res.json()).error, 'string');
});

test('알 수 없는 API 경로는 404', async () => {
  const res = await fetch(base + '/api/unknown');
  assert.equal(res.status, 404);
});

test('GET /: index.html 정적 응답', async () => {
  const res = await fetch(base + '/');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  const html = await res.text();
  assert.match(html, /<html/i);
  assert.match(html, /칸반 보드/);
});

test('정적 파일: CSS/JS 제공, 없는 파일은 404', async () => {
  let res = await fetch(base + '/style.css');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/css/);
  await res.arrayBuffer();

  res = await fetch(base + '/app.js');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /javascript/);
  await res.arrayBuffer();

  res = await fetch(base + '/no-such-file.txt');
  assert.equal(res.status, 404);
  await res.arrayBuffer();
});
