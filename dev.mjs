import { spawn } from 'node:child_process';

const procs = [
  spawn(process.execPath, ['server.js'], { cwd: 'backend', stdio: 'inherit' }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { cwd: 'frontend', stdio: 'inherit' }),
];

let stopping = false;
const shutdown = (code = 0) => {
  if (stopping) return;
  stopping = true;
  for (const p of procs) {
    if (!p.killed) p.kill();
  }
  process.exit(code);
};

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

for (const p of procs) {
  p.on('exit', (code) => shutdown(code ?? 0));
}
