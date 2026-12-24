// Test Movie for exported SWFs, inside the web editor. Game files live in IndexedDB and
// are served from ./vfs/ by sw.js, so the movie can load them by relative path.
import { put, get, del, keys } from './db.js';

const ready = navigator.serviceWorker.register('./sw.js', { type: 'module' })
  .then(() => navigator.serviceWorker.ready);
const box = document.createElement('div');
box.style.cssText = 'position:fixed;inset:0;z-index:99;display:none;flex-direction:column;background:#222;color:#eee;font:13px sans-serif';
box.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:12px;padding:8px;align-items:center">
  <b id="t-name">Test SWF</b><button id="t-run">Test</button><button id="t-save">Download</button>
  <label>Game files (levels.txt, *.as): <input id="t-files" type="file" multiple></label>
  <span id="t-list"></span><button id="t-close">Close</button></div>
  <div id="t-stage" style="flex:1;min-height:0"></div>`;
document.body.append(box);
const $ = id => box.querySelector('#' + id);
let movie, name;

// .as files are compile inputs: hand them to the editor before the next export.
async function sync() {
  const all = await keys();
  for (const k of all) {
    if (/\.as$/i.test(k)) window.anicraftAddAs?.(k, await (await get(k)).text());
  }
  $('t-list').replaceChildren(...all.map(k => {
    const b = document.createElement('button');
    b.textContent = k + ' ✕';
    b.onclick = async () => { await del(k); window.anicraftRemoveAs?.(k); sync(); };
    return b;
  }));
}
$('t-files').onchange = async e => {
  for (const f of e.target.files) {
    // Games written on Windows often split text files on CRLF.
    const data = /\.txt$/i.test(f.name) ? new Blob([(await f.text()).replace(/\r?\n/g, '\r\n')]) : f;
    await put(f.name, data);
  }
  e.target.value = '';
  sync();
};
const close = () => { $('t-stage').replaceChildren(); box.style.display = 'none'; };
$('t-close').onclick = close;
$('t-run').onclick = async () => {
  await ready;
  await put(name, new Blob([movie]));
  const player = window.RufflePlayer.newest().createPlayer();
  player.style.cssText = 'width:100%;height:100%';
  $('t-stage').replaceChildren(player);
  player.ruffle().load({ url: './vfs/' + encodeURIComponent(name), base: './vfs/', allowScriptAccess: false, autoplay: 'on',
    // Ruffle on the web has no system fonts: without these, device-font text is invisible.
    fontSources: ['Regular', 'Bold'].map(w => new URL(`./fonts/LiberationSans-${w}.ttf`, location.href).href),
    defaultFonts: Object.fromEntries(['sans', 'serif', 'typewriter'].map(k => [k, ['Liberation Sans']])) });
};
$('t-save').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([movie]));
  a.download = name;
  a.click();
};
// Called by the editor (src/web.rs) instead of a plain download for .swf files.
window.anicraftSwf = (file, bytes) => {
  name = file; movie = bytes.slice();
  $('t-name').textContent = file;
  box.style.display = 'flex';
  sync();
};
// The editor's exports exist only once its module has started.
const timer = setInterval(() => { if (window.anicraftAddAs) { clearInterval(timer); sync(); } }, 500);
