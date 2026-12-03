import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

export const COLUMNS = ['todo', 'doing', 'done'];

export const DEFAULT_DATA_FILE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  'data',
  'cards.json'
);

function fail(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

export function createStore(filePath = DEFAULT_DATA_FILE) {
  function read() {
    let text;
    try {
      text = readFileSync(filePath, 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
    if (text.trim() === '') return [];
    const data = JSON.parse(text);
    if (!Array.isArray(data)) {
      throw new Error('카드 데이터 파일 형식이 올바르지 않습니다: ' + filePath);
    }
    return data;
  }

  function write(cards) {
    mkdirSync(dirname(filePath), { recursive: true });
    const tmp = filePath + '.tmp';
    writeFileSync(tmp, JSON.stringify(cards, null, 2) + '\n', 'utf8');
    renameSync(tmp, filePath);
  }

  function listCards() {
    return read();
  }

  function addCard(title) {
    if (typeof title !== 'string' || title.trim() === '') {
      throw fail('INVALID', '제목은 비어 있을 수 없습니다.');
    }
    const cards = read();
    const card = {
      id: randomUUID(),
      title: title.trim(),
      column: 'todo',
      createdAt: new Date().toISOString(),
    };
    cards.push(card);
    write(cards);
    return card;
  }

  function moveCard(id, direction) {
    if (direction !== 'next' && direction !== 'prev') {
      throw fail('INVALID', 'direction은 "next" 또는 "prev"여야 합니다.');
    }
    const cards = read();
    const card = cards.find((c) => c.id === id);
    if (!card) throw fail('NOT_FOUND', '카드를 찾을 수 없습니다.');
    const index = COLUMNS.indexOf(card.column);
    const target = index + (direction === 'next' ? 1 : -1);
    if (target < 0 || target >= COLUMNS.length) {
      throw fail('INVALID', '더 이상 그 방향으로 옮길 수 없습니다.');
    }
    card.column = COLUMNS[target];
    write(cards);
    return card;
  }

  function deleteCard(id) {
    const cards = read();
    const index = cards.findIndex((c) => c.id === id);
    if (index === -1) throw fail('NOT_FOUND', '카드를 찾을 수 없습니다.');
    const [removed] = cards.splice(index, 1);
    write(cards);
    return removed;
  }

  return { listCards, addCard, moveCard, deleteCard };
}
