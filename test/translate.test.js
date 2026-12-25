'use strict';
// Берет настоящую страницу AgentMemory из npm и проверяет перевод целиком.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync, execSync } = require('child_process'), acorn = require('acorn');
const { build, MARK } = require('../lib/build'), { run } = require('../cli');
const VERSION = process.env.AGENTMEMORY_VERSION || '0.9.40';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'am-ru-'));
execSync(`npm pack @agentmemory/agentmemory@${VERSION} --silent`, { cwd: dir });
execFileSync('tar', ['xzf', fs.readdirSync(dir).find(f => f.endsWith('.tgz'))], { cwd: dir });
const page = path.join(dir, 'package', 'dist', 'viewer', 'index.html'), source = fs.readFileSync(page, 'utf8'), result = build(source);
const script = result.s.slice(result.s.indexOf('>', result.s.search(/<script[\s>]/)) + 1, result.s.lastIndexOf('</script>'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('все места найдены', () => { assert.deepStrictEqual(result.warn, []); assert.ok(result.n > 1500); });
test('скрипт страницы разбирается', () => { acorn.parse(script, { ecmaVersion: 'latest', allowReturnOutsideFunction: true }); });
test('меню переведено, логика и метки страницы целы', () => {
  assert.match(result.s, /Обзор/); assert.ok(result.s.includes(MARK));
  for (const id of ['data-action="reconnect-now"', '__AGENTMEMORY_VERSION__', "case 'health': renderHealth()"]) assert.ok(result.s.includes(id), id);
});
test('числа склоняются', () => {
  const ruPl = new Function(script.match(/function ruPl[^\n]+/)[0] + ';return ruPl')(), f = 'сессия|сессии|сессий';
  assert.deepStrictEqual([0, 1, 2, 5, 11, 12, 21, 22, 111].map(n => ruPl(n, f)), ['сессий', 'сессия', 'сессии', 'сессий', 'сессий', 'сессий', 'сессия', 'сессии', 'сессий']);
});
test('повтор запроса состояния добавлен', () => assert.match(result.s, /if \(!snap\) \{ setTimeout/));
test('install, повторный install и uninstall возвращают исходный файл', () => {
  const quiet = () => {};
  run('install', page, quiet); const once = fs.readFileSync(page, 'utf8'); run('install', page, quiet);
  assert.strictEqual(fs.readFileSync(page, 'utf8'), once); run('uninstall', page, quiet);
  assert.strictEqual(fs.readFileSync(page, 'utf8'), source); assert.ok(!fs.existsSync(page + '.en'));
});
test('длинного и среднего тире в переводе нет', () => { for (const f of ['dict', 'server', 'values', 'forms']) assert.doesNotMatch(Object.values(require(`../data/${f}.json`)).flat().filter((_, i, a) => f !== 'server' || i % 2).join('\n'), /[\u2013\u2014]/); });
