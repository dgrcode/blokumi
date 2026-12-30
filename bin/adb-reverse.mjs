#!/usr/bin/env node
// Keeps `adb reverse` set up for every connected Android device. It applies the
// reverse again after a disconnect, a reboot or an adb server restart.
//
// Usage:
//   node bin/adb-reverse.mjs                     # the watcher only
//   node bin/adb-reverse.mjs -- expo start       # the watcher and a command in one process
//
// Config (env vars):
//   ADB_REVERSE_PORTS=3000,8081   ports to reverse (default: 3000 for the web server, 8081 for Metro)
//   ADB=/path/to/adb              adb binary (default: "adb" on PATH)
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ADB = process.env.ADB ?? 'adb';
const PORTS = (process.env.ADB_REVERSE_PORTS ?? '3000,8081')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);
const POLL_MS = 3000;

const sep = process.argv.indexOf('--');
const childCmd = sep === -1 ? [] : process.argv.slice(sep + 1);

const color = code => s => `\x1b[${code}m${s}\x1b[0m`;
const green = color(32),
  yellow = color(33),
  red = color(31),
  dim = color(2),
  cyan = color(36);
const log = msg => console.log(`${cyan('[adb]')} ${msg}`);

const adb = async (...args) => (await run(ADB, args, { timeout: 5000 })).stdout;

// serial -> { name, text } of the last status we printed
const status = new Map();
let lastGlobal = '';
let shuttingDown = false;
let tracker;
let child;

function reportGlobal(text) {
  if (text !== lastGlobal) {
    lastGlobal = text;
    if (text) log(text);
  }
}

function report(device, text) {
  const prev = status.get(device.serial);
  if (prev?.text !== text)
    log(`${device.name} ${dim(`(${device.serial})`)}: ${text}`);
  status.set(device.serial, { name: device.name, text });
}

async function listDevices() {
  const out = await adb('devices', '-l');
  return out
    .split('\n')
    .slice(1) // "List of devices attached"
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('*'))
    .map(line => {
      const [serial, state, ...rest] = line.split(/\s+/);
      const model = rest
        .find(r => r.startsWith('model:'))
        ?.slice(6)
        .replaceAll('_', ' ');
      return { serial, state, name: model ?? serial };
    });
}

async function ensureReversed(serial) {
  try {
    const existing = (await adb('-s', serial, 'reverse', '--list'))
      .split('\n')
      .map(l => l.trim().split(/\s+/));
    const has = p =>
      existing.some(t => t.at(-2) === `tcp:${p}` && t.at(-1) === `tcp:${p}`);
    for (const p of PORTS.filter(p => !has(p))) {
      await adb('-s', serial, 'reverse', `tcp:${p}`, `tcp:${p}`);
    }
    return green(`✓ reversed ${PORTS.map(p => `:${p}`).join(' ')}`);
  } catch (e) {
    return red(`✗ reverse failed: ${(e.stderr || e.message).trim()}`);
  }
}

let running = false;
let pending = false;
async function reconcile() {
  if (shuttingDown) return;
  if (running) {
    pending = true;
    return;
  }
  running = true;
  try {
    const devices = await listDevices();
    const seen = new Set();
    for (const d of devices) {
      seen.add(d.serial);
      if (d.state === 'device') report(d, await ensureReversed(d.serial));
      else if (d.state === 'unauthorized')
        report(d, yellow('unauthorized: accept the prompt on the phone'));
      else report(d, yellow(d.state)); // offline, connecting, etc.
    }
    for (const [serial, prev] of status) {
      if (!seen.has(serial)) {
        log(`${prev.name} ${dim(`(${serial})`)}: ${red('disconnected')}`);
        status.delete(serial);
      }
    }
    reportGlobal(
      devices.length === 0 ? dim('no device connected, waiting…') : ''
    );
  } catch (e) {
    reportGlobal(red(`adb error: ${(e.stderr || e.message).trim()}`));
  } finally {
    running = false;
    if (pending) {
      pending = false;
      reconcile();
    }
  }
}

let debounce;
const schedule = () => {
  clearTimeout(debounce);
  debounce = setTimeout(reconcile, 250);
};

// `adb track-devices` pushes an update whenever a device connects/disconnects/changes state.
function track() {
  if (shuttingDown) return;
  tracker = spawn(ADB, ['track-devices'], {
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  tracker.stdout.on('data', schedule);
  tracker.on('error', () => {});
  tracker.on('exit', () => setTimeout(track, 2000)); // adb server restarted; reattach
}

function shutdown(code = 0) {
  shuttingDown = true;
  tracker?.removeAllListeners('exit');
  tracker?.kill();
  process.exit(code);
}

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    if (child && child.exitCode === null) child.kill(sig);
    else shutdown(0);
  });
}

if (childCmd.length) {
  child = spawn(childCmd[0], childCmd.slice(1), {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  child.on('exit', code => shutdown(code ?? 0));
}

try {
  await adb('version');
  log(
    `watching for devices, keeping ${PORTS.map(p => `tcp:${p}`).join(', ')} reversed`
  );
  track();
  setInterval(reconcile, POLL_MS); // safety net: catches reverses lost without a device event
  reconcile();
} catch {
  log(
    red(
      `adb not found ("${ADB}"). Install platform-tools or set ADB=/path/to/adb.`
    )
  );
  if (!childCmd.length) process.exit(1);
}
