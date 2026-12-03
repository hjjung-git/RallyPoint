import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore, COLUMNS } from '../store.js';

let dir;
let file;
let store;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'kanban-store-'));
  file = join(dir, 'nested', 'cards.json');
  store = createStore(file);
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

test('COLUMNS 순서', () => {
  assert.deepEqual(COLUMNS, ['todo', 'doing', 'done']);
});

test('파일이 없으면 빈 목록', () => {
  assert.deepEqual(store.listCards(), []);
});

test('빈 파일은 빈 목록', async () => {
  await rm(join(dir, 'nested'), { recursive: true, force: true });
  const s = createStore(join(dir, 'empty.json'));
  await writeFile(join(dir, 'empty.json'), '  \n');
  assert.deepEqual(s.listCards(), []);
});

test('addCard: todo 열로 시작하고 제목을 다듬는다', () => {
  const card = store.addCard('  첫 카드  ');
  assert.equal(card.column, 'todo');
  assert.equal(card.title, '첫 카드');
  assert.equal(typeof card.id, 'string');
  assert.ok(card.id.length > 0);
  assert.deepEqual(store.listCards(), [card]);
});

test('addCard: id는 서로 다르다', () => {
  const a = store.addCard('a');
  const b = store.addCard('b');
  assert.notEqual(a.id, b.id);
});

test('addCard: 공백/비문자열 제목 거부', () => {
  for (const bad of ['', '   ', '\n\t', undefined, null, 5, {}]) {
    assert.throws(() => store.addCard(bad), { code: 'INVALID' });
  }
  assert.deepEqual(store.listCards(), []);
});

test('moveCard: next로 todo→doing→done', () => {
  const card = store.addCard('x');
  assert.equal(store.moveCard(card.id, 'next').column, 'doing');
  assert.equal(store.moveCard(card.id, 'next').column, 'done');
  assert.equal(store.listCards()[0].column, 'done');
});

test('moveCard: prev로 done→doing→todo', () => {
  const card = store.addCard('x');
  store.moveCard(card.id, 'next');
  store.moveCard(card.id, 'next');
  assert.equal(store.moveCard(card.id, 'prev').column, 'doing');
  assert.equal(store.moveCard(card.id, 'prev').column, 'todo');
});

test('moveCard: 경계에서는 INVALID이고 열이 바뀌지 않는다', () => {
  const card = store.addCard('x');
  assert.throws(() => store.moveCard(card.id, 'prev'), { code: 'INVALID' });
  assert.equal(store.listCards()[0].column, 'todo');
  store.moveCard(card.id, 'next');
  store.moveCard(card.id, 'next');
  assert.throws(() => store.moveCard(card.id, 'next'), { code: 'INVALID' });
  assert.equal(store.listCards()[0].column, 'done');
});

test('moveCard: 잘못된 direction은 INVALID', () => {
  const card = store.addCard('x');
  for (const bad of [undefined, '', 'up', 'NEXT', 1, null]) {
    assert.throws(() => store.moveCard(card.id, bad), { code: 'INVALID' });
  }
});

test('moveCard: 없는 id는 NOT_FOUND', () => {
  assert.throws(() => store.moveCard('nope', 'next'), { code: 'NOT_FOUND' });
});

test('moveCard: 다른 카드는 영향 없음', () => {
  const a = store.addCard('a');
  const b = store.addCard('b');
  store.moveCard(a.id, 'next');
  const cards = store.listCards();
  assert.equal(cards.find((c) => c.id === a.id).column, 'doing');
  assert.equal(cards.find((c) => c.id === b.id).column, 'todo');
});

test('deleteCard: 삭제하고 삭제된 카드를 반환', () => {
  const a = store.addCard('a');
  const b = store.addCard('b');
  const removed = store.deleteCard(a.id);
  assert.equal(removed.id, a.id);
  assert.deepEqual(store.listCards().map((c) => c.id), [b.id]);
});

test('deleteCard: 없는 id는 NOT_FOUND', () => {
  store.addCard('a');
  assert.throws(() => store.deleteCard('nope'), { code: 'NOT_FOUND' });
  assert.equal(store.listCards().length, 1);
});

test('새 store로 다시 열어도 데이터 유지', () => {
  const a = store.addCard('a');
  const b = store.addCard('b');
  store.moveCard(b.id, 'next');
  store.deleteCard(a.id);

  const reloaded = createStore(file);
  const cards = reloaded.listCards();
  assert.equal(cards.length, 1);
  assert.equal(cards[0].id, b.id);
  assert.equal(cards[0].title, 'b');
  assert.equal(cards[0].column, 'doing');
});
