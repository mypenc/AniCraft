// Loads carykh/5b into the built player in Chrome: compiles the .fla, runs it, takes screenshots.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const types = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm' };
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
  // Click down the middle of the movie to get past the menu, then try the controls.
  let n = 2;
  for (const y of [0.45, 0.6, 0.75]) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * y);
    await page.waitForTimeout(4000);
    await page.screenshot({ path: `shots/${n++}-click.png` });
  }
  for (const key of ['Enter', 'ArrowRight', 'ArrowUp']) {
    await page.keyboard.down(key);
    await page.waitForTimeout(1500);
    await page.keyboard.up(key);
  }
  await page.screenshot({ path: `shots/${n}-keys.png` });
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
// The shipped SWF, for comparison.
await page.setInputFiles('#pick', '/tmp/5b/5b.swf');
await page.locator('li', { hasText: '5b.swf' }).getByRole('button', { name: 'Run' }).click();
await page.waitForTimeout(20000);
await page.screenshot({ path: 'shots/9-original-5b.png' });
const original = await crash();
fs.writeFileSync('shots/console.txt', [report, '--- original 5b.swf', original, '--- console', ...lines.map(l => l.slice(0, 600))].join('\n'));
console.log(log);
console.log(lines.slice(-60).join('\n'));
console.log('::notice::' + log.replace(/\n/g, ' ').slice(0, 3000));
if (!failed && !/ 0 failed/.test(log)) failed = new Error('some scripts did not compile');
await browser.close();
server.close();
if (failed) { console.error(failed); process.exit(1); }
