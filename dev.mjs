import { spawn } from 'node:child_process';

// Jalankan backend dan Vite lewat node.exe yang sama agar tidak bergantung pada shell/PATH berbeda di Windows maupun Unix.
const procs = [
  spawn(process.execPath, ['server.js'], { cwd: 'backend', stdio: 'inherit' }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { cwd: 'frontend', stdio: 'inherit' }),
];

// Guard agar sinyal exit berantai tidak memicu shutdown berulang kali.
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

// Jika salah satu proses mati atau crash, matikan proses pasangannya supaya tidak tersisa port yatim.
for (const p of procs) {
  p.on('exit', (code) => shutdown(code ?? 0));
}
