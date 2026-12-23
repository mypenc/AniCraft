// Loads carykh/5b into the built player in Chrome: compiles the .fla, runs it, takes screenshots.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const types = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let p = path.join('dist/player', decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (err, data) => {
    res.writeHead(err ? 404 : 200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
    res.end(err ? '' : data);
  });
}).listen(8080);

fs.mkdirSync('shots', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const lines = [];
page.on('console', m => lines.push(m.text()));
page.on('pageerror', e => lines.push('PAGEERROR ' + e.message));
let failed;
try {
  await page.goto('http://localhost:8080/');
  await page.waitForSelector('body[data-ready]');
  await page.setInputFiles('#pick', ['FSELA.fla', 'levels.txt', 'Character.as'].map(f => '/tmp/5b/' + f));
  const levels = page.waitForResponse(r => r.url().endsWith('levels.txt'), { timeout: 600000 });
  await page.getByRole('button', { name: 'Compile & Run' }).click();
  const response = await levels;
  console.log('levels.txt status', response.status());
  if (response.status() !== 200) throw new Error('levels.txt was not served');
  await page.waitForTimeout(15000);
  await page.screenshot({ path: 'shots/1-loaded.png' });
  const box = await page.locator('#stage').boundingBox();
  // NEW GAME, then advance the dialogue and try the controls.
  await page.mouse.move(box.x + box.width * 0.83, box.y + box.height * 0.668, { steps: 5 });
  await page.waitForTimeout(500);
  for (let i = 0; i < 2; i++) {
    await page.mouse.down();
    await page.waitForTimeout(1000);
    await page.mouse.up();
    await page.waitForTimeout(2000);
    await page.mouse.move(box.x + box.width * 0.83 + 3, box.y + box.height * 0.668, { steps: 3 });
    await page.waitForTimeout(1000);
  }
  await page.waitForTimeout(5000);
  await page.screenshot({ path: 'shots/2-new-game.png' });
  // Level 001 on the level select screen.
  await page.mouse.move(box.x + box.width * 0.096, box.y + box.height * 0.19, { steps: 5 });
  await page.waitForTimeout(1000);
  await page.mouse.down();
  await page.waitForTimeout(1000);
  await page.mouse.up();
  await page.waitForTimeout(4000);
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Enter', { delay: 150 });
    await page.waitForTimeout(700);
  }
  await page.screenshot({ path: 'shots/3-after-dialogue.png' });
  for (const [i, key] of ['ArrowRight', 'ArrowLeft'].entries()) {
    await page.keyboard.down(key);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `shots/${4 + i}-${key}.png` });
    await page.keyboard.up(key);
  }
} catch (e) {
  failed = e;
  await page.screenshot({ path: 'shots/error.png' });
}
const log = await page.locator('#log').textContent();
// Ruffle's crash screen lives in shadow DOM; Playwright's locators see into it.
const crash = async () => {
  const details = page.getByText('View Error Details');
  if (!(await details.count())) return '';
  await details.first().click();
  await page.waitForTimeout(1000);
  return page.locator('#stage textarea').first().inputValue().catch(() => page.locator('#stage').innerText());
};
const report = await crash();
if (report) failed ??= new Error('Ruffle crashed on the compiled movie');
// Keep our compiled movie so it can be compared tag by tag with Flash's own export.
const b64 = await page.evaluate(async () => {
  const bytes = new Uint8Array(await (await fetch('vfs/FSELA.compiled.swf')).arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
});
fs.writeFileSync('shots/FSELA.compiled.swf', Buffer.from(b64, 'base64'));
// Flash's own exports, driven through the same steps.
let original = '';
for (const name of ['FSELA', '5b']) {
  await page.setInputFiles('#pick', `/tmp/5b/${name}.swf`);
  await page.locator('li', { hasText: new RegExp(`^　${name}\\.swf`) }).getByRole('button', { name: 'Run' }).click();
  await page.waitForTimeout(20000);
  await page.screenshot({ path: `shots/ref-${name}-1-menu.png` });
  const box = await page.locator('#stage').boundingBox();
  await page.mouse.move(box.x + box.width * 0.83, box.y + box.height * 0.668, { steps: 5 });
  await page.waitForTimeout(500);
  for (let i = 0; i < 2; i++) {
    await page.mouse.down();
    await page.waitForTimeout(1000);
    await page.mouse.up();
    await page.waitForTimeout(2000);
    await page.mouse.move(box.x + box.width * 0.83 + 3, box.y + box.height * 0.668, { steps: 3 });
    await page.waitForTimeout(1000);
  }
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `shots/ref-${name}-2-new-game.png` });
  await page.mouse.move(box.x + box.width * 0.096, box.y + box.height * 0.19, { steps: 5 });
  await page.waitForTimeout(1000);
  await page.mouse.down();
  await page.waitForTimeout(1000);
  await page.mouse.up();
  await page.waitForTimeout(4000);
  for (let i = 0; i < 8; i++) { await page.keyboard.press('Enter', { delay: 150 }); await page.waitForTimeout(700); }
  await page.screenshot({ path: `shots/ref-${name}-3-after-dialogue.png` });
  original += await crash();
}
fs.writeFileSync('shots/console.txt', [report, '--- original 5b.swf', original, '--- console', ...lines.map(l => l.slice(0, 600))].join('\n'));
console.log(log);
console.log(lines.slice(-60).join('\n'));
console.log('::notice::' + log.replace(/\n/g, ' ').slice(0, 3000));
if (!failed && !/ 0 failed/.test(log)) failed = new Error('some scripts did not compile');
await browser.close();
server.close();
if (failed) { console.error(failed); process.exit(1); }
