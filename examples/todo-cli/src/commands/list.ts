import type { Todo } from "../types.ts";
import { loadTodos } from "../store.ts";

export function listCommand(args: string[], file: string): string {
  void args;
  const todos: Todo[] = loadTodos(file);
  if (todos.length === 0) {
    return "No todos yet. Add one with: add <title>";
  }
  return todos
    .map((t) => (t.done ? "[x] " : "[ ] ") + t.id + " " + t.title)
    .join("\n");
}
