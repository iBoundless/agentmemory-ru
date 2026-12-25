#!/usr/bin/env node
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { execSync } = require('child_process');
const { build, MARK } = require('./lib/build');

const REL = path.join('dist', 'viewer', 'index.html');
const PKG = path.join('@agentmemory', 'agentmemory');
const HELP = `Русский интерфейс для AgentMemory

  agentmemory-ru install     включить русский (повторять после обновления AgentMemory)
  agentmemory-ru uninstall   вернуть английский
  agentmemory-ru status      показать, что найдено и какой язык включен

  --path <папка или index.html>   где установлен AgentMemory, если он не найден сам`;

function entries(dir) { try { return fs.readdirSync(dir).map(n => path.join(dir, n)); } catch { return []; } }
function candidates() {
  const out = [];
  for (const p of entries('/proc')) { // запущенный сервер, только Linux
    if (!/^\d+$/.test(path.basename(p))) continue;
    try { const cwd = fs.readlinkSync(path.join(p, 'cwd')); if (cwd.endsWith(PKG)) out.push(cwd); } catch { /* чужой процесс */ }
  }
  if (out.length) return pages(out); // сервер запущен: меняем только его страницу
  try { out.push(path.join(execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(), PKG)); } catch { /* npm нет */ }
  for (const base of [path.join(os.homedir(), '.npm', '_npx'), path.join(process.env.LOCALAPPDATA || os.homedir(), 'npm-cache', '_npx')])
    for (const d of entries(base)) out.push(path.join(d, 'node_modules', PKG));
  out.push(path.join(process.cwd(), 'node_modules', PKG));
  return pages(out);
}
function pages(dirs) { return [...new Set(dirs)].map(d => path.join(d, REL)).filter(f => fs.existsSync(f)); }
function fromOption(p) {
  for (const f of [p, path.join(p, REL), path.join(p, 'node_modules', PKG, REL)]) if (fs.existsSync(f) && fs.statSync(f).isFile()) return f;
  throw new Error(`В ${p} нет страницы AgentMemory (${REL})`);
}
function write(file, text) { const tmp = file + '.tmp'; fs.writeFileSync(tmp, text, { mode: fs.statSync(file).mode & 0o777 }); fs.renameSync(tmp, file); }
function version(file) { try { return JSON.parse(fs.readFileSync(path.join(path.dirname(file), '..', '..', 'package.json'), 'utf8')).version; } catch { return '?'; } }

function run(command, file, log = console.log) {
  const original = file + '.en', current = fs.readFileSync(file, 'utf8'), russian = current.includes(MARK);
  log(`${file}\n  AgentMemory ${version(file)}, язык: ${russian ? 'русский' : 'английский'}`);
  if (command === 'status') return;
  if (command === 'uninstall') {
    if (!russian) return log('  Уже английский');
    write(file, fs.readFileSync(original, 'utf8')); fs.unlinkSync(original);
    return log('  Возвращен английский. Обновите страницу в браузере.');
  }
  const source = russian ? fs.readFileSync(original, 'utf8') : current;
  const result = build(source); // при ошибке страница остается прежней
  if (!russian) fs.writeFileSync(original, source);
  write(file, result.s);
  result.warn.forEach(w => log('  Осталось английским, место изменилось: ' + w));
  log(`  Переведено мест: ${result.n}. Обновите страницу в браузере.`);
}

function main(argv) {
  const i = argv.indexOf('--path'), given = i >= 0 ? argv[i + 1] : process.env.AGENTMEMORY_PATH;
  const command = argv.filter((_, k) => i < 0 || (k !== i && k !== i + 1))[0];
  if (!['install', 'uninstall', 'status'].includes(command) || (i >= 0 && !given)) { console.log(HELP); process.exitCode = command && command !== '--help' ? 1 : 0; return; }
  try {
    const files = given ? [fromOption(given)] : candidates();
    if (!files.length) throw new Error('AgentMemory не найден. Укажите папку: --path /путь/к/@agentmemory/agentmemory');
    files.forEach(f => run(command, f));
  } catch (e) {
    console.error('Ошибка: ' + (e.code === 'EACCES' || e.code === 'EPERM' ? `нет прав на запись: ${e.path}. Запустите от владельца этой папки` : e.message)); process.exitCode = 1;
  }
}
module.exports = { run };
if (require.main === module) main(process.argv.slice(2));
