import * as vfs from './db.js';

const $ = id => document.getElementById(id);
const log = m => { $('log').textContent += '\n' + m; $('log').scrollTop = 1e9; };
let cwd = '';           // '' or 'folder/sub/'
const folders = new Set();
let player;

const dirOf = p => p.slice(0, p.lastIndexOf('/') + 1);
const url = p => 'vfs/' + p.split('/').map(encodeURIComponent).join('/');

async function ready() {
  await navigator.serviceWorker.register('sw.js', { type: 'module' });
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller)
    await new Promise(ok => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
}

function button(text, fn) {
  const b = document.createElement('button');
  b.textContent = text;
  b.onclick = () => Promise.resolve(fn()).catch(e => log('Error: ' + (e.message || e)));
  return b;
}
function row(label, ...buttons) {
  const li = document.createElement('li');
  const s = document.createElement('span');
  s.textContent = label;
  li.append(s, ...buttons);
  return li;
}

async function render() {
  const paths = (await vfs.keys()).sort();
  const dirs = new Set(['', ...folders]);
  for (const p of paths) {
    const parts = p.split('/').slice(0, -1);
    parts.forEach((_, i) => dirs.add(parts.slice(0, i + 1).join('/') + '/'));
  }
  $('cwd').textContent = '/' + cwd;
  $('files').replaceChildren();
  for (const d of [...dirs].sort()) {
    const head = row('📁 /' + d);
    head.className = 'dir' + (d === cwd ? ' cur' : '');
    head.firstChild.onclick = () => { cwd = d; render(); };
    $('files').append(head);
    for (const p of paths.filter(p => dirOf(p) === d)) {
      const ext = p.split('.').pop().toLowerCase();
      const actions = [];
      if (ext === 'swf') actions.push(button('Run', () => run(p)));
      if (ext === 'fla') actions.push(button('Compile & Run', () => build(p)));
      actions.push(button('⤓', () => download(p)), button('✕', async () => { await vfs.del(p); render(); }));
      $('files').append(row('　' + p.slice(d.length), ...actions));
    }
  }
}

async function download(p) {
  save(await vfs.get(p), p.slice(dirOf(p).length));
}
function save(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function build(path) {
  const dir = dirOf(path);
  const as = (await vfs.keys()).filter(p => p.startsWith(dir) && p.toLowerCase().endsWith('.as'));
  const sources = await Promise.all(as.map(async p => (await vfs.get(p)).text()));
  const fla = new Uint8Array(await (await vfs.get(path)).arrayBuffer());
  log(`Compiling ${path} with ${as.length} .as file(s)… large files can take a while.`);
  const worker = new Worker('compile-worker.js', { type: 'module' });
  const result = await new Promise((ok, no) => {
    worker.onmessage = e => ok(e.data);
    worker.onerror = e => no(new Error(e.message || 'compiler crashed'));
    worker.postMessage({ fla, names: as.map(p => p.slice(dir.length)), sources }, [fla.buffer]);
  }).finally(() => worker.terminate());
  if (result.error) return log('Compile failed: ' + result.error);
  const { info } = result;
  log(`Compiled ${info.compiled} script(s), ${info.unsupported} failed.`);
  info.notes.forEach(n => log('• ' + n));
  const out = path.replace(/\.fla$/i, '.compiled.swf');
  await vfs.put(out, new Blob([result.swf]));
  await render();
  await run(out);
}

async function run(path) {
  player?.remove();
  player = window.RufflePlayer.newest().createPlayer();
  $('stage').append(player);
  await player.ruffle().load({
    url: url(path),
    base: new URL(url(dirOf(path)) || 'vfs/', location.href).href,
    autoplay: 'on',
    unmuteOverlay: 'hidden',
    allowScriptAccess: false,
    logLevel: 'info',
    fontSources: ['fonts/LiberationSans-Regular.ttf', 'fonts/LiberationSans-Bold.ttf'].map(f => new URL(f, location.href).href),
    defaultFonts: { sans: ['Liberation Sans'], serif: ['Liberation Sans'], typewriter: ['Liberation Sans'] },
  });
  log('Running ' + path);
  player.focus();
}

// --- adding files ---
async function add(path, file) {
  if ($('crlf').checked && path.toLowerCase().endsWith('.txt')) {
    // Work on bytes so that any text encoding survives.
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!bytes.includes(13) && bytes.includes(10)) {
      const fixed = [];
      for (const b of bytes) { if (b === 10) fixed.push(13); fixed.push(b); }
      file = new Blob([new Uint8Array(fixed)]);
      log(`Converted ${path} to Windows line endings.`);
    }
  }
  await vfs.put(cwd + path, file);
}
async function walk(entry, prefix) {
  if (entry.isFile) return add(prefix + entry.name, await new Promise((ok, no) => entry.file(ok, no)));
  const reader = entry.createReader();
  for (;;) {
    const batch = await new Promise((ok, no) => reader.readEntries(ok, no));
    if (!batch.length) return;
    for (const e of batch) await walk(e, prefix + entry.name + '/');
  }
}
const drop = $('drop');
addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
addEventListener('dragleave', () => drop.classList.remove('over'));
addEventListener('drop', async e => {
  e.preventDefault();
  drop.classList.remove('over');
  // Entries must be read before the first await.
  const entries = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
  for (const entry of entries) await walk(entry, '');
  render();
});
$('pick').onchange = async e => {
  for (const f of e.target.files) await add(f.name, f);
  e.target.value = '';
  render();
};
$('mkdir').onclick = () => {
  const name = prompt('Folder name')?.replace(/^\/+|\/+$/g, '');
  if (name) { cwd += name + '/'; folders.add(cwd); render(); }
};
$('clear').onclick = async () => {
  if (confirm('Delete every file? Save data is kept.')) { await vfs.clear(); folders.clear(); cwd = ''; render(); }
};

// --- SharedObjects: Ruffle keeps them in localStorage as base64 .sol files ---
const decode = v => { try { const b = Uint8Array.from(atob(v), c => c.charCodeAt(0)); return b[0] === 0 && b[1] === 0xbf ? b : null; } catch { return null; } };
function saves() {
  $('saves').replaceChildren();
  for (const key of Object.keys(localStorage)) {
    const bytes = decode(localStorage.getItem(key));
    if (!bytes) continue;
    $('saves').append(row(key,
      button('⤓', () => save(new Blob([bytes]), key.split('/').pop() + '.sol')),
      button('✕', () => { player?.remove(); localStorage.removeItem(key); saves(); })));
  }
}
$('refresh').onclick = saves;
$('sol').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  const key = prompt('Save under which key? Use a key from the list to replace it.', Object.keys(localStorage).find(k => decode(localStorage.getItem(k))) || '');
  if (key) {
    player?.remove();
    localStorage.setItem(key, btoa(Array.from(new Uint8Array(await f.arrayBuffer()), b => String.fromCharCode(b)).join('')));
    saves();
  }
  e.target.value = '';
};

await ready();
await render();
saves();
document.body.dataset.ready = '1';
