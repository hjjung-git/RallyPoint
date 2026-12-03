import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addCommand } from "../src/commands/add.ts";
import { listCommand } from "../src/commands/list.ts";
import { doneCommand } from "../src/commands/done.ts";

let dir;
let file;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "todo-test-"));
  file = join(dir, "todos.json");
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

test("list on empty store shows a hint", () => {
  assert.match(listCommand([], file), /No todos yet/);
});

test("add then list shows the new todo", () => {
  addCommand(["buy", "milk"], file);
  const out = listCommand([], file);
  assert.match(out, /\[ \] 1 buy milk/);
  const saved = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(saved.length, 1);
  assert.equal(saved[0].title, "buy milk");
  assert.equal(saved[0].done, false);
});

test("add assigns increasing ids", () => {
  addCommand(["first"], file);
  addCommand(["second"], file);
  const out = listCommand([], file);
  assert.match(out, /1 first/);
  assert.match(out, /2 second/);
});

test("done marks a todo as completed", () => {
  addCommand(["write tests"], file);
  addCommand(["other"], file);
  doneCommand(["1"], file);
  const lines = listCommand([], file).split("\n");
  assert.equal(lines[0], "[x] 1 write tests");
  assert.equal(lines[1], "[ ] 2 other");
  const saved = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(saved[0].done, true);
});

test("done with unknown id throws", () => {
  addCommand(["task"], file);
  assert.throws(() => doneCommand(["99"], file), /not found/i);
});

test("done with invalid id throws", () => {
  addCommand(["task"], file);
  assert.throws(() => doneCommand(["abc"], file), /valid numeric id/);
  assert.throws(() => doneCommand([], file), /valid numeric id/);
});

test("add with empty title throws", () => {
  assert.throws(() => addCommand([], file), /Title is required/);
  assert.throws(() => addCommand(["   "], file), /Title is required/);
});
