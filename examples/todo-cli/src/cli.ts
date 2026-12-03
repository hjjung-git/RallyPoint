import { addCommand } from "./commands/add.ts";
import { listCommand } from "./commands/list.ts";
import { doneCommand } from "./commands/done.ts";
import { getDataFile } from "./store.ts";

const USAGE = [
  "Usage:",
  "  add <title>   Add a new todo",
  "  list          List all todos",
  "  done <id>     Mark a todo as done",
].join("\n");

const commands: Record<
  string,
  (args: string[], file: string) => string
> = {
  add: addCommand,
  list: listCommand,
  done: doneCommand,
};

function main(): void {
  const [name, ...args] = process.argv.slice(2);
  const run = name !== undefined && Object.hasOwn(commands, name)
    ? commands[name]
    : undefined;
  if (!run) {
    if (name !== undefined) {
      console.error("Unknown command: " + name);
    }
    console.error(USAGE);
    process.exit(1);
  }
  try {
    console.log(run(args, getDataFile()));
  } catch (err) {
    console.error("Error: " + (err instanceof Error ? err.message : String(err)));
    process.exit(1);
  }
}

main();
