// PostToolUse hook: formats the file Claude just edited. Never blocks the edit.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const prettier = join(root, 'node_modules', 'prettier', 'bin', 'prettier.cjs');

let input = '';
for await (const chunk of process.stdin) input += chunk;

const file = JSON.parse(input).tool_input?.file_path;
const path = file && relative(root, file);
const inProject = path && !path.startsWith('..') && !isAbsolute(path);

if (inProject && existsSync(file) && existsSync(prettier)) {
  // Run from the root so that .prettierignore applies.
  spawnSync(process.execPath, [prettier, '--write', '--ignore-unknown', path], { cwd: root, stdio: 'ignore' });
}
