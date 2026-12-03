import type { Todo } from "../types.ts";
import { loadTodos, saveTodos } from "../store.ts";

export function doneCommand(args: string[], file: string): string {
  const raw = (args[0] ?? "").trim();
  if (!/^\d+$/.test(raw)) {
    throw new Error("A valid numeric id is required. Usage: done <id>");
  }
  const id = Number(raw);
  const todos: Todo[] = loadTodos(file);
  const todo = todos.find((t) => t.id === id);
  if (!todo) {
    throw new Error("Todo not found: #" + id);
  }
  if (todo.done) {
    return "Already done #" + id + ": " + todo.title;
  }
  todo.done = true;
  saveTodos(file, todos);
  return "Done #" + id + ": " + todo.title;
}
