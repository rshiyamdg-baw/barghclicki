import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

// Run the existing local content service alongside Next's hot-reloading frontend.
const children = new Set();
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  process.exitCode = code;
}
function start(args, env = process.env) {
  const child = spawn(process.execPath, args, { stdio: 'inherit', env });
  children.add(child);
  child.on('error', (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on('exit', (code) => {
    children.delete(child);
    stop(code ?? 0);
  });
  return child;
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop());
let existingContentServer = false;
try {
  const response = await fetch('http://127.0.0.1:3101/api/assistant/config', {
    signal: AbortSignal.timeout(1000),
  });
  const config = await response.json();
  existingContentServer = response.ok && typeof config.available === 'boolean';
} catch {
  // Start our content service when it is not already running.
}
if (!existingContentServer) {
  start(['--env-file-if-exists=.dev.vars', '--import', 'tsx', 'scripts/preview.mjs'], {
    ...process.env,
    PORT: '3101',
  });
}
start([resolve('node_modules/next/dist/bin/next'), 'dev', ...process.argv.slice(2)]);
