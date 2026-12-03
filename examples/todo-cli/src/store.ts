import { readFileSync, writeFileSync } from "node:fs";
import type { Todo } from "./types.ts";

export function getDataFile(): string {
  return process.env.TODO_FILE || "todos.json";
}

export function loadTodos(file: string): Todo[] {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (err) {
    if ((err as { code?: string }).code === "ENOENT") {
      return [];
    }
    throw err;
  }
  if (text.trim() === "") {
    return [];
  }
  const data: unknown = JSON.parse(text);
  if (!Array.isArray(data)) {
    throw new Error("Invalid data file: expected a JSON array (" + file + ")");
  }
  return data as Todo[];
}

export function saveTodos(file: string, todos: Todo[]): void {
  writeFileSync(file, JSON.stringify(todos, null, 2) + "\n", "utf8");
}
