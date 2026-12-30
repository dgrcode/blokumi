#!/usr/bin/env node
// Runs the Maestro CLI with the given arguments, after a check that the
// installed version is the one in apps/mobile/.maestro/VERSION.
//
// `--level N` runs only the flows tagged level-1 to level-N. A flow with no
// level tag runs only when `--level` is not given.
//
// Usage:
//   node bin/maestro.mjs test .maestro --platform=ios
//   node bin/maestro.mjs test .maestro --platform=ios --level 2
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const versionFile = new URL('../apps/mobile/.maestro/VERSION', import.meta.url);
const wanted = readFileSync(versionFile, 'utf8').trim();
const install = `curl -Ls https://get.maestro.mobile.dev | MAESTRO_VERSION=${wanted} bash`;

let installed;
try {
  // `maestro --version` can print notices before the version.
  installed = execFileSync('maestro', ['--version'], { encoding: 'utf8' })
    .trim()
    .split('\n')
    .at(-1)
    .trim();
} catch {
  console.error(
    `Maestro is not installed. Install version ${wanted}:\n  ${install}`
  );
  process.exit(1);
}

if (installed !== wanted) {
  console.error(
    `Maestro ${installed} is installed, but the flows need ${wanted}. Install it:\n  ${install}`
  );
  process.exit(1);
}

const args = process.argv.slice(2);
const levelAt = args.findIndex(
  arg => arg === '--level' || arg.startsWith('--level=')
);
if (levelAt !== -1) {
  const [flag] = args.splice(levelAt, 1);
  const value = flag.includes('=')
    ? flag.slice('--level='.length)
    : args.splice(levelAt, 1)[0];
  const level = Number(value);
  if (!Number.isInteger(level) || level < 1) {
    console.error(`--level needs a whole number of 1 or more, not "${value}".`);
    process.exit(1);
  }
  const tags = Array.from({ length: level }, (_, i) => `level-${i + 1}`);
  args.push(`--include-tags=${tags.join(',')}`);
}

/**
 * Makes each connected Android emulator show its on-screen keyboard. With a
 * hardware keyboard, Gboard shows a floating toolbar button instead, and that
 * button can cover the element that a flow taps. Gboard applies the setting
 * when it starts, so the keyboard app restarts. The setting stays on the
 * emulator after the run.
 */
function showEmulatorKeyboards() {
  const adb = (...adbArgs) =>
    execFileSync(process.env.ADB ?? 'adb', adbArgs, { encoding: 'utf8' });
  for (const [, serial] of adb('devices').matchAll(
    /^(emulator-\d+)\tdevice$/gm
  )) {
    const shell = (...command) => adb('-s', serial, 'shell', ...command);
    shell('settings', 'put', 'secure', 'show_ime_with_hard_keyboard', '1');
    const keyboard = shell('settings', 'get', 'secure', 'default_input_method');
    shell('am', 'force-stop', keyboard.split('/')[0]);
  }
}

if (args.includes('--platform=android')) showEmulatorKeyboards();

const result = spawnSync('maestro', args, {
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
