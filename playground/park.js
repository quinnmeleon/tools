'use strict';

const byId = id => document.getElementById(id);
const library = byId('pool-dialog');
const rideDialog = byId('ride-dialog');
const notesDialog = byId('notes-dialog');
const extensionDialog = byId('extension-dialog');
const bugDialog = byId('bug-dialog');
const map = byId('map');
const parentOrigin = location.protocol === 'file:' ? 'null' : location.origin;
const targetOrigin = parentOrigin === 'null' ? '*' : parentOrigin;
const mapEntries = [];
const sessionPieces = new Map();
const resultQueue = [];
let pieces = [];
let picked = null;
let stage = 'raw';
let ride = null;
let bugRoute = null;
let noticeTimer;
let assetUrls = [];
let previewUrl = '';
let examplePromise;
let persistent = true;

const dateText = when => new Date(when).toLocaleString('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
});
const fileSize = bytes => bytes < 1024 ** 2
  ? Math.max(1, Math.round(bytes / 1024)) + ' KB'
  : (bytes / 1024 ** 2).toFixed(1) + ' MB';
const kindNames = { image: '图片', video: '影片', audio: '音频', file: '文件' };
const icons = { image: '▧', video: '▷', audio: '♫', file: '◫' };

function node(tag, content, className) {
  const el = document.createElement(tag);
  if (content !== undefined) el.textContent = content;
  if (className) el.className = className;
  return el;
}

function control(label, action, className = 'outline') {
  const button = node('button', label, className);
  button.type = 'button';
  button.addEventListener('click', action);
  return button;
}

function notify(message) {
  const note = byId('notice');
  const active = [...document.querySelectorAll('dialog[open]')].at(-1);
  (active || document.body).append(note);
  note.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { note.textContent = ''; }, 4500);
}

function saveDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = node('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function isCompatible(facility, item) {
  return !!item && facility.accepts?.includes(mediaKind(item));
}

function selected() { return pieces.find(item => item.id === picked); }

function take(id, { redraw = true } = {}) {
  picked = id;
  const item = selected();
  byId('carried').hidden = !item;
  byId('carried-name').textContent = item?.name || '';
  byId('trail-tip').textContent = item
    ? '选一处亮起来的设施，或把文件卡拖到地图上。'
    : '从素材池拿一份素材，接得住它的设施就会亮。';
  for (const [facility, el] of mapEntries) {
    const ready = isCompatible(facility, item);
    el.classList.toggle('accepts', !!ready);
    el.classList.toggle('incompatible', !!item && !!facility.accepts && !ready);
  }
  if (redraw && library.open) renderPool();
}

async function refresh() {
  pieces = (await PoolStore.read('pieces')).concat([...sessionPieces.values()].map(entry => entry.item))
    .sort((a, b) => b.when - a.when);
  byId('pool-count').textContent = pieces.length;
  if (!selected()) picked = null;
  take(picked);
  if (notesDialog.open) renderNotes();
}

function showPool(preferStage) {
  if (preferStage) stage = preferStage;
  if (!library.open) library.showModal();
  renderPool();
}

function getBlob(id) {
  return sessionPieces.get(id)?.blob || PoolStore.read('blobs', id);
}

async function importFiles(files, { celebrate = true, example = false } = {}) {
  const added = [];
  for (const file of files) {
    if (!(file instanceof File) || !file.size) continue;
    const item = pieceOf(file, file.name, 'raw', { example });
    try {
      await PoolStore.addPiece(item, file, 'import', { name: item.name, stage: item.stage });
    } catch {
      sessionPieces.set(item.id, { item, blob: file });
      persistent = false;
    }
    added.push(item);
  }
  stage = 'raw';
  await refresh();
  if (!added.length) {
    notify('没有读到文件。文件夹可以先打开，再选择里面的文件。');
    return [];
  }
  take(added.at(-1).id);
  if (celebrate) splash(0.5, 0.56);
  notify(persistent
    ? (added.length === 1 ? '素材落进池里了。' : added.length + ' 件素材落进池里了。')
    : '素材已放入这次会话。浏览器暂存空间不足，请下载想留下的结果。');
  return added;
}

async function ensureExample() {
  const previous = pieces.find(item => item.example && item.stage === 'raw');
  if (previous) { stage = 'raw'; take(previous.id); return previous; }
  if (!examplePromise) {
    examplePromise = (async () => {
      notify('正在画示例影片。');
      const file = await ParkDemo.file();
      const files = await importFiles([file], { example: true });
      if (!files.length) throw Error('Missing sample');
      return files[0];
    })().finally(() => { examplePromise = null; });
  }
  return examplePromise;
}

function showDemo() {
  ensureExample().then(() => showPool('raw')).catch(() => notify('示例没打开。还可以从池里放入自己的影片。'));
}

function disposePoolUrls() {
  for (const url of assetUrls) URL.revokeObjectURL(url);
  assetUrls = [];
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = '';
}

function renderPool() {
  disposePoolUrls();
  const target = byId('pool-grid');
  const detail = byId('piece');
  const list = pieces.filter(item => item.stage === stage);
  const focusId = document.activeElement?.dataset.piece;
  target.replaceChildren();
  detail.replaceChildren();
  detail.hidden = true;
  for (const button of document.querySelectorAll('.pool-tabs button')) {
    const type = button.dataset.stage;
    button.setAttribute('aria-pressed', String(type === stage));
    button.querySelector('span').textContent = pieces.filter(item => item.stage === type).length;
  }
  byId('pool-hint').textContent = picked
    ? '已经拿起一件。可在下方选设施，或把文件卡拖到地图。'
    : '选一件带去游玩，也可以把文件直接拖进池子。';
  byId('pool-storage').textContent = persistent
    ? '素材在此浏览器，可随时单独下载。'
    : '有素材只存在于这次会话，请先下载。';
  if (!list.length) {
    const message = {
      raw: '池子里还空着。放入自己的图片、影片或其他文件。',
      process: '设施吐出来的东西，可以先留在这里。',
      work: '想留下的成品，可以收进这里，再拿出去继续玩。'
    };
    target.append(node('p', message[stage], 'pool-empty'));
  }
  for (const item of list) {
    const kind = mediaKind(item);
    const thumbnail = node('span', undefined, 'thumbnail');
    if (kind === 'image' || item.example) {
      const img = node('img');
      img.alt = '';
      img.loading = 'lazy';
      thumbnail.append(img);
      if (item.example) img.src = ParkDemo.poster();
      else Promise.resolve(getBlob(item.id)).then(blob => {
        if (!thumbnail.isConnected || !blob) return;
        img.src = URL.createObjectURL(blob);
        assetUrls.push(img.src);
      }).catch(() => {});
      img.onerror = () => thumbnail.replaceChildren(node('span', icons[kind]));
    } else thumbnail.append(node('span', icons[kind]));
    const card = control('', () => take(item.id), 'file-tile');
    card.dataset.piece = item.id;
    card.draggable = true;
    card.setAttribute('aria-label', '选择 ' + item.name);
    card.setAttribute('aria-pressed', String(item.id === picked));
    card.append(thumbnail, node('b', item.name), node('small', kindNames[kind] + ' · ' + fileSize(item.size)));
    card.addEventListener('dragstart', event => {
      event.dataTransfer.setData('application/x-odd-things-material', item.id);
      event.dataTransfer.setData('text/plain', item.name);
      event.dataTransfer.effectAllowed = 'copy';
      take(item.id, { redraw: false });
      // Native dialogs block the map. The drag keeps its data as the pool closes.
      requestAnimationFrame(() => {
        if (library.open && !rideDialog.open) library.close();
      });
    });
    target.append(card);
    if (focusId === item.id) card.focus({ preventScroll: true });
  }
  const item = selected();
  if (item?.stage === stage) renderPiece(item, detail);
  renderResults();
}

function renderPiece(item, detail) {
  detail.hidden = false;
  const kind = mediaKind(item);
  const display = node('div');
  const info = node('div');
  const heading = node('h3', item.name);
  const meta = PARK.stages[item.stage] + ' · ' + kindNames[kind] + ' · ' + fileSize(item.size);
  info.append(heading, node('p', meta));
  const parent = pieces.find(piece => piece.id === item.parentId);
  if (parent) info.append(control('来自 ' + parent.name, () => showSource(parent), 'quiet'));
  else if (item.sourceName) info.append(node('p', '来源 ' + item.sourceName));
  if (item.rideName) info.append(node('p', '经过 ' + item.rideName));
  const actions = node('div', undefined, 'piece-operations');
  actions.append(control('下载这份', () => downloadPiece(item)));
  if (item.stage === 'process') actions.append(control('收为作品', () => setStage(item, 'work')));
  if (item.stage === 'work') actions.append(control('放回过程库', () => setStage(item, 'process')));
  info.append(actions);
  const matches = node('div', undefined, 'piece-rides');
  for (const facility of PARK.facilities.filter(f => isCompatible(f, item))) {
    matches.append(control('去' + facility.name, () => openRide(facility, item), facility.tone));
  }
  if (matches.children.length) info.append(matches);
  else info.append(node('p', '这类文件可以留在池里。当前没有设施能直接读它。'));
  detail.append(display, info);
  if (kind === 'file') display.append(node('span', icons.file, 'thumbnail'));
  else Promise.resolve(getBlob(item.id)).then(blob => {
    if (!display.isConnected || !blob) return;
    const viewer = node(kind === 'image' ? 'img' : kind);
    previewUrl = URL.createObjectURL(blob);
    viewer.src = previewUrl;
    if (kind === 'image') viewer.alt = item.name;
    else {
      viewer.controls = true;
      viewer.preload = 'metadata';
      viewer.playsInline = true;
    }
    viewer.onerror = () => display.replaceChildren(node('p', '浏览器无法预览，可以下载原文件。'));
    display.append(viewer);
  }).catch(() => {});
}

function showSource(item) {
  stage = item.stage;
  take(item.id);
}

async function downloadPiece(item) {
  try {
    const blob = await getBlob(item.id);
    if (!blob) throw Error('Missing piece');
    saveDownload(blob, item.name);
  } catch { notify('这份文件暂时读不到。'); }
}

async function setStage(item, next) {
  const revised = { ...item, stage: next };
  try {
    if (sessionPieces.has(item.id)) sessionPieces.get(item.id).item = revised;
    else await PoolStore.updatePiece(revised, 'stage', { name: item.name, stage: next });
    stage = next;
    await refresh();
    notify('已放入' + PARK.stages[next] + '。');
  } catch { notify('没能改动这个分类。文件还在原来的库里。'); }
}

function makeEntry(facility, mobile) {
  const entry = node(facility.url ? 'a' : 'button', undefined,
    'ride-entry ' + (mobile ? '' : 'map-label ') + facility.tone);
  if (facility.url) {
    entry.href = facility.url;
    entry.target = '_blank';
    entry.rel = 'noopener noreferrer';
    entry.addEventListener('click', () => logVisit(facility));
  } else {
    entry.type = 'button';
    entry.addEventListener('click', () => goRide(facility));
    if (!mobile) wireRideDrop(entry, facility);
  }
  if (!mobile) {
    entry.style.left = facility.x + '%';
    entry.style.top = facility.y + '%';
  }
  entry.title = facility.subtitle + ' · ' + facility.name;
  entry.append(node('b', facility.name), node('small', facility.subtitle));
  mapEntries.push([facility, entry]);
  return entry;
}

function goRide(facility) {
  const item = selected();
  if (item && !isCompatible(facility, item)) {
    notify(facility.name + '接收' + facility.accepts.map(kind => kindNames[kind]).join('、') + '。这次先空手进去。');
  }
  openRide(facility, isCompatible(facility, item) ? item : null);
}

function logVisit(facility, item) {
  PoolStore.write([PoolStore.record('visit', {
    ride: facility.name, name: item?.name || ''
  })]).catch(() => {});
}

function wireRideDrop(entry, facility) {
  entry.addEventListener('dragover', event => {
    if (!hasDrop(event)) return;
    event.preventDefault();
    event.stopPropagation();
    entry.classList.add('drop-ready');
  });
  entry.addEventListener('dragleave', () => entry.classList.remove('drop-ready'));
  entry.addEventListener('drop', async event => {
    if (!hasDrop(event)) return;
    event.preventDefault();
    event.stopPropagation();
    entry.classList.remove('drop-ready');
    map.classList.remove('drop-in');
    const id = event.dataTransfer.getData('application/x-odd-things-material');
    const localFiles = [...event.dataTransfer.files];
    const added = id ? [] : await importFiles(localFiles);
    const item = id ? pieces.find(piece => piece.id === id) :
      added.find(piece => isCompatible(facility, piece)) || added.at(-1);
    if (!item) return;
    if (isCompatible(facility, item)) openRide(facility, item);
    else notify(facility.name + '接收' + facility.accepts.map(kind => kindNames[kind]).join('、') + '。素材已经在池里。');
  });
}

function hasDrop(event, fileOnly = false) {
  const types = event.dataTransfer?.types || [];
  return types.includes('Files') || (!fileOnly && types.includes('application/x-odd-things-material'));
}

function dropzone(el) {
  el.addEventListener('dragover', event => {
    if (!hasDrop(event, true)) return;
    event.preventDefault();
    el.classList.add('drop-in');
  });
  el.addEventListener('dragleave', event => {
    if (!el.contains(event.relatedTarget)) el.classList.remove('drop-in');
  });
  el.addEventListener('drop', async event => {
    if (!hasDrop(event)) return;
    event.preventDefault();
    el.classList.remove('drop-in');
    if (event.dataTransfer.files.length) {
      await importFiles([...event.dataTransfer.files]);
      showPool('raw');
    }
  });
}

function clearRide() {
  if (ride) clearTimeout(ride.deadline);
  ride = null;
  byId('ride-stage').replaceChildren();
}

function openRide(facility, item) {
  if (library.open) library.close();
  if (bugDialog.open) bugDialog.close();
  clearRide();
  const token = newId();
  const frame = node('iframe');
  frame.title = facility.name;
  frame.allow = 'camera; microphone; fullscreen';
  frame.setAttribute('allowfullscreen', '');
  const entry = new URL('rides/' + facility.id + '/index.html', location.href);
  entry.searchParams.set('park', token);
  frame.src = entry.href;
  const session = { facility, token, frame, item, sourceName: '', deadline: null, sent: false };
  ride = session;
  byId('ride-title').textContent = facility.name;
  byId('ride-tip').textContent = facility.hint;
  byId('ride-source').textContent = item ? '正在带入 ' + item.name : '空手进入';
  byId('ride-shelf').disabled = false;
  if (!rideDialog.open) rideDialog.showModal();
  byId('ride-stage').replaceChildren(frame);
  renderResults();
  session.deadline = setTimeout(() => {
    if (ride === session) byId('ride-source').textContent = '设施连接较慢，可以在下方直接选文件。';
  }, 13000);
  logVisit(facility, item);
}

async function receiveRide(event) {
  const active = ride;
  const data = event.data;
  if (!active || event.source !== active.frame.contentWindow || event.origin !== parentOrigin ||
      data?.channel !== 'odd-things-v1' || data.token !== active.token) return;
  if (data.type === 'ready' && !active.sent) {
    clearTimeout(active.deadline);
    active.sent = true;
    const item = active.item;
    if (!item) return;
    byId('ride-source').textContent = '正在读 ' + item.name;
    try {
      const blob = await getBlob(item.id);
      if (!blob) throw Error('Missing piece');
      if (ride !== active) return;
      const file = new File([blob], item.name, { type: item.type });
      event.source.postMessage({ channel: data.channel, type: 'load', token: active.token, file }, targetOrigin);
    } catch {
      if (ride === active) byId('ride-source').textContent = '读取失败，可在设施里重新选择文件。';
    }
    return;
  }
  if (data.type === 'loaded') {
    byId('ride-source').textContent = data.ok && active.item
      ? '带入 ' + active.item.name
      : '设施没能打开这份素材，可以在下方换一个文件。';
    if (!data.ok) active.item = null;
    return;
  }
  if (data.type === 'source') {
    active.item = null;
    active.sourceName = typeof data.name === 'string' ? data.name.slice(0, 240) : '';
    byId('ride-source').textContent = active.sourceName ? '设施内选了 ' + active.sourceName : '设施里换了素材';
    return;
  }
  if (data.type === 'result' && data.blob instanceof Blob && data.blob.size && typeof data.filename === 'string') {
    const name = data.filename.trim().slice(0, 240);
    if (!name) return;
    resultQueue.push({
      id: newId(), name, blob: data.blob, parentId: active.item?.id,
      sourceName: active.item?.name || active.sourceName, rideName: active.facility.name,
      session: active.token
    });
    byId('ride-source').textContent = '有新结果浮出水面';
    splash(0.5, 0.56);
    renderResults();
  }
}

function renderResults() {
  const containers = [
    [byId('ride-results'), ride ? resultQueue.filter(result => result.session === ride.token) : []],
    [byId('pool-results'), resultQueue]
  ];
  for (const [container, list] of containers) {
    container.hidden = !list.length;
    container.replaceChildren();
    for (const result of list) {
      const line = node('div', undefined, 'result-line');
      const label = node('span', result.name);
      const actions = node('div', undefined, 'result-actions');
      const stash = control('留到过程库', () => {
        stash.disabled = collect.disabled = true;
        retain(result, 'process');
      }, 'primary');
      const collect = control('收为作品', () => {
        stash.disabled = collect.disabled = true;
        retain(result, 'work');
      });
      actions.append(stash, collect, control('下载', () => saveDownload(result.blob, result.name)),
        control('放它走', () => discardResult(result), 'quiet'));
      line.append(label, actions);
      container.append(line);
    }
  }
}

function discardResult(result) {
  const index = resultQueue.indexOf(result);
  if (index !== -1) resultQueue.splice(index, 1);
  renderResults();
}

async function retain(result, category) {
  if (result.saving || !resultQueue.includes(result)) return;
  result.saving = true;
  const item = pieceOf(result.blob, result.name, category, {
    parentId: result.parentId, sourceName: result.sourceName, rideName: result.rideName
  });
  try {
    await PoolStore.addPiece(item, result.blob, 'result', { name: item.name, stage: category,
      ride: result.rideName, from: result.sourceName });
  } catch {
    sessionPieces.set(item.id, { item, blob: result.blob });
    persistent = false;
  }
  discardResult(result);
  stage = category;
  await refresh();
  take(item.id);
  if (ride) byId('ride-source').textContent = '结果已放入' + PARK.stages[category];
  notify(persistent ? '收进' + PARK.stages[category] + '了。' : '已收进本次会话。请下载保留。');
}

function labelEvent(event) {
  if (event.kind === 'import') return '放入素材 · ' + event.name;
  if (event.kind === 'visit') return '进入' + event.ride + (event.name ? ' · 带着 ' + event.name : '');
  if (event.kind === 'stage') return '放进' + PARK.stages[event.stage] + ' · ' + event.name;
  return event.ride + ' → ' + PARK.stages[event.stage] + ' · ' + event.name +
    (event.from ? ' ← ' + event.from : '');
}

function historyLine(date, title, content) {
  const row = node('li');
  const when = node('time', date);
  row.append(when, node('b', title));
  if (content) row.append(node('p', content));
  return row;
}

async function renderNotes() {
  byId('park-history').replaceChildren(...PARK.history.map(entry => historyLine(entry.date, entry.title, entry.text)));
  const events = (await PoolStore.read('activity')).sort((a, b) => b.when - a.when);
  byId('play-log').replaceChildren(...(events.length
    ? events.slice(0, 12).map(entry => historyLine(dateText(entry.when), labelEvent(entry)))
    : [node('li', '还没有游玩记录。放一份素材进来试试。')]));
}

async function exportLog() {
  const lines = ['# 怪东西游乐场 · 游玩记录', '', '园区版本 ' + PARK.version,
    '', '## 园区发展', ''];
  for (const entry of PARK.history) lines.push('- ' + entry.date + ' ' + entry.title + '。' + entry.text);
  lines.push('', '## 我的游玩记录', '');
  for (const entry of (await PoolStore.read('activity')).sort((a, b) => a.when - b.when)) {
    lines.push('- ' + dateText(entry.when) + ' · ' + labelEvent(entry).replace(/[\r\n]+/g, ' '));
  }
  lines.push('', '这份记录含素材文件名和路线。素材文件单独保存在当前浏览器。');
  saveDownload(new Blob([lines.join('\n') + '\n'], { type: 'text/markdown;charset=utf-8' }), '怪东西游乐场_游玩记录.md');
}

async function renderGates() {
  const list = byId('satellites');
  const own = await PoolStore.read('gates');
  list.replaceChildren();
  for (const gate of [...PARK.satellites, ...own]) {
    let url;
    try { url = new URL(gate.url); } catch { continue; }
    if (url.protocol !== 'https:') continue;
    const link = node('a', gate.name + ' ↗');
    link.href = url.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const item = node('li');
    item.append(link);
    list.append(item);
  }
}

function pickBugRoute() {
  const sampleDefault = PARK.facilities.find(item => item.id === 'gesture-fossil');
  const item = selected();
  let options = PARK.facilities.filter(facility => isCompatible(facility, item));
  if (!options.length) options = [sampleDefault, PARK.facilities.find(item => item.id === 'time-mold')];
  const alternatives = options.filter(option => option !== bugRoute);
  const chosen = alternatives.length ? alternatives : options;
  bugRoute = chosen[Math.floor(Math.random() * chosen.length)];
  const clues = {
    'gesture-fossil': '它想把这段动作压进石头，留下几条后来还能动的线。',
    'time-mold': '它在水边捡到了孢子，想看看同一块画面能不能长出两个时间。',
    'other-senses': '它想用复眼看这一段，试试哪只小眼会看见上一秒。',
    'breath-brush': '它想找个地方，把线吹得偏离原来的路。'
  };
  byId('bug-hint').textContent = clues[bugRoute.id] + ' 去' + bugRoute.name + '试试。';
  byId('bug-shuffle').disabled = options.length < 2;
  byId('bug-go').textContent = isCompatible(bugRoute, item) ? '带着素材跟它走 ↗' : '带一段示例跟它走 ↗';
}

for (const facility of PARK.facilities) {
  byId('map-pins').append(makeEntry(facility, false));
  byId('mobile-rides').append(makeEntry(facility, true));
}
dropzone(map);
dropzone(library);
document.addEventListener('dragover', event => { if (hasDrop(event, true)) event.preventDefault(); });
document.addEventListener('drop', event => { if (hasDrop(event, true)) event.preventDefault(); });
window.addEventListener('message', receiveRide);

for (const id of ['open-pool', 'pond']) byId(id).onclick = () => showPool(selected()?.stage);
for (const id of ['drop-start', 'pool-add']) byId(id).onclick = () => {
  const input = byId('files');
  (library.open ? library : document.body).append(input);
  input.click();
};
byId('demo-start').onclick = byId('pool-demo').onclick = showDemo;
byId('put-down').onclick = () => take(null);
byId('carried-name').draggable = true;
byId('carried-name').ondragstart = event => {
  const item = selected();
  if (!item) { event.preventDefault(); return; }
  event.dataTransfer.setData('application/x-odd-things-material', item.id);
  event.dataTransfer.setData('text/plain', item.name);
  event.dataTransfer.effectAllowed = 'copy';
};
byId('files').onchange = async event => {
  const files = [...event.target.files];
  event.target.value = '';
  if (files.length) { await importFiles(files); showPool('raw'); }
};
for (const button of document.querySelectorAll('.pool-tabs button')) {
  button.onclick = () => { stage = button.dataset.stage; renderPool(); };
}

for (const button of document.querySelectorAll('[data-close]')) {
  button.onclick = () => button.closest('dialog').close();
}
library.addEventListener('close', () => { if (!library.open) disposePoolUrls(); });
byId('ride-shelf').onclick = () => showPool(selected()?.stage);
byId('leave-ride').onclick = () => {
  const needsPool = resultQueue.length > 0;
  rideDialog.close();
  clearRide();
  if (needsPool) showPool();
};
rideDialog.addEventListener('close', () => { if (!rideDialog.open) clearRide(); });

function showNotes() {
  notesDialog.showModal();
  renderNotes().catch(() => notify('暂时无法读取游玩记录。'));
}

byId('open-notes').onclick = showNotes;
byId('export-log').onclick = () => exportLog().catch(() => notify('记录暂时无法导出。'));
byId('open-extension').onclick = () => { extensionDialog.showModal(); renderGates(); };
byId('new-gate').onsubmit = async event => {
  event.preventDefault();
  const form = new FormData(event.target);
  try {
    const name = form.get('name').trim();
    const url = new URL(form.get('url'));
    if (!name || url.protocol !== 'https:') throw Error('Link must use https');
    const id = newId();
    await PoolStore.write([['gates', id, { name, url: url.href }]]);
    event.target.reset();
    await renderGates();
    notify('新的入口留在园区里了。');
  } catch { notify('请输入名称和一个有效的 HTTPS 链接。'); }
};

byId('moth').onclick = () => { pickBugRoute(); bugDialog.showModal(); };
byId('bug-shuffle').onclick = pickBugRoute;
byId('bug-go').onclick = async event => {
  const option = bugRoute;
  const button = event.currentTarget;
  button.disabled = true;
  let item = selected();
  try {
    if (!isCompatible(option, item)) item = await ensureExample();
    if (bugDialog.open) openRide(option, item);
  } catch { notify('示例未能打开，可以用自己的素材再试。'); }
  finally { button.disabled = false; }
};

const pixels = byId('little-lives');
const paint = pixels.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let ripples = [];
let lastFrame = 0;

function splash(x, y) {
  ripples.push({ x: x * pixels.width, y: y * pixels.height, start: performance.now() });
}

function drawPark(now) {
  requestAnimationFrame(drawPark);
  if (!paint || document.hidden || now - lastFrame < 75) return;
  lastFrame = now;
  const W = pixels.width, H = pixels.height, beat = Math.floor(now / 180);
  paint.clearRect(0, 0, W, H);
  if (!reduced.matches) {
    const motes = [[.12, .21], [.30, .16], [.40, .33], [.68, .30], [.86, .13], [.92, .55], [.37, .78]];
    for (let i = 0; i < motes.length; i++) {
      const [x, y] = motes[i];
      const t = beat + i * 7;
      const xx = Math.round(x * W + Math.sin(t * .13) * 10);
      const yy = Math.round(y * H + Math.cos(t * .17) * 7);
      paint.fillStyle = t % 12 < 5 ? '#fcf0a9' : '#cfeeb6b0';
      paint.fillRect(xx, yy, 2, 2);
      if (t % 12 < 3) {
        paint.fillRect(xx - 2, yy, 1, 2);
        paint.fillRect(xx, yy - 2, 2, 1);
      }
    }
  }
  ripples = ripples.filter(effect => now - effect.start < 1300);
  for (const effect of ripples) {
    const phase = (now - effect.start) / 1300;
    const radius = reduced.matches ? 18 : 4 + phase * 35;
    paint.fillStyle = '#e0ffe2';
    paint.globalAlpha = 1 - phase;
    for (let step = 0; step < 32; step++) {
      const angle = step * Math.PI / 16;
      paint.fillRect(Math.round(effect.x + Math.cos(angle) * radius),
        Math.round(effect.y + Math.sin(angle) * radius * .48), 2, 1);
    }
  }
  paint.globalAlpha = 1;
}

PoolStore.persistent().then(value => {
  persistent = value;
  return refresh();
}).catch(() => notify('素材池没有打开。可以试试重新载入此页。'));
requestAnimationFrame(drawPark);
