import type { Todo } from "../types.ts";
import { loadTodos, saveTodos } from "../store.ts";

export function addCommand(args: string[], file: string): string {
  const title = args.join(" ").trim();
  if (title === "") {
    throw new Error("Title is required. Usage: add <title>");
  }
  const todos: Todo[] = loadTodos(file);
  const id = todos.reduce((max, t) => Math.max(max, t.id), 0) + 1;
  const todo: Todo = {
    id,
    title,
    done: false,
    createdAt: new Date().toISOString(),
  };
  todos.push(todo);
  saveTodos(file, todos);
  return "Added #" + id + ": " + title;
}
