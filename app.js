'use strict';
const $ = id => document.getElementById(id);
const asset = name => (window.embeddedAssets || {})[name] || 'assets/' + name;
const defaultTitles = [
 '年初玩的牌组','年底玩的牌组','最常玩的牌组','最喜欢的今年新卡','最喜欢的频道',
 '主观最有潜力的卡','正在等降价的卡','最想放宽限制的卡','最想禁止的卡','最不想遇上的卡',
 '今年卡图最美的卡','卡包开出最贵的卡','买过最贵的卡','买了但没用到的卡','想买但没买的卡',
 '组过最奇葩的牌组','组过最强的牌组','强度最恶心的牌组','主观最讨厌的牌组','最希望强化的牌组'
];
const defaultSheetTitle = '2026年度个人OCG/MD总结';
const maxCells = defaultTitles.length;
const blankParams = new URLSearchParams(location.hash.slice(1));
const blankId = blankParams.get('blank') || '';
const isBlankSheet = /^[a-f0-9-]{36}$/.test(blankId);
const initialCount = isBlankSheet ? validCount(Number(blankParams.get('count'))) : maxCells;
const initialTitle = isBlankSheet ? '' : defaultSheetTitle;
const initialTitles = isBlankSheet ? Array(maxCells).fill('') : defaultTitles;
const draftKey = name => isBlankSheet ? 'blank-' + blankId + ':' + name : name;
let sheetTitle = initialTitle, visibleCount = initialCount;
let titles = [...initialTitles], notes = Array(maxCells).fill('');
function validCount(n) {
 return Number.isInteger(n) && n >= 1 && n <= maxCells ? n : maxCells;
}
function currentSheet() { return { sheetTitle, visibleCount, titles, notes, cells }; }
function emptySheet(count, heading, labels) {
 return {sheetTitle:heading, visibleCount:count, titles:[...labels], notes:Array(maxCells).fill(''), cells:Array.from({length:maxCells},()=>[])};
}
const fontFamily = 'Arial, "Microsoft YaHei", sans-serif';
const measure = document.createElement('canvas').getContext('2d');
const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, {granularity:'grapheme'}) : null;

function textBlock(value, maxWidth, size, bold) {
 const weight = bold ? 700 : 400;
 measure.font = weight + ' ' + size + 'px ' + fontFamily;
 const lines = [];
 for (const paragraph of value.replace(/\r\n?/g, '\n').split('\n')) {
  let line = '';
  // Keep Latin words intact when possible. Long words still wrap inside the cell.
  const parts = paragraph.match(/[a-zA-Z0-9_'’-]+|[ \t]+|[^a-zA-Z0-9_'’\- \t]+/gu) || [];
  for (const part of parts) {
   if (measure.measureText(part).width <= maxWidth && /^[a-zA-Z0-9_'’-]+$/.test(part)) {
    if (line && measure.measureText(line + part).width > maxWidth) { lines.push(line.trimEnd()); line = ''; }
    line += part;
    continue;
   }
   const chars = graphemes ? Array.from(graphemes.segment(part), s => s.segment) : Array.from(part);
   for (const ch of chars) {
    if (line && measure.measureText(line + ch).width > maxWidth) { lines.push(line.trimEnd()); line = ''; }
    line += ch;
   }
  }
  lines.push(line.trimEnd());
 }
 return { lines, size, weight, leading: Math.ceil(size * 1.32) };
}

function sheetLayout(maxColumns = 5, sheet = currentSheet()) {
 const {sheetTitle, visibleCount, titles, notes, cells} = sheet;
 const cols = Math.min(maxColumns, Math.ceil(Math.sqrt(visibleCount)));
 const rowCount = Math.ceil(visibleCount / cols);
 const width = cols * 242;
 const heading = textBlock(sheetTitle, width - 24, Math.min(44, Math.round(width / 14)), true);
 const titleHeight = heading.lines.length * heading.leading + 22;
 const items = [];
 let y = titleHeight;
 for (let row = 0; row < rowCount; row++) {
  const length = Math.floor(visibleCount / rowCount) + Number(row < visibleCount % rowCount);
  const w = width / length, rowItems = [];
  for (let col = 0; col < length; col++) {
   const index = items.length + col;
   const label = textBlock(titles[index], w - 14, 24, true);
   const note = notes[index].trim() ? textBlock(notes[index], w - 22, 21, false) : null;
   const original = area(index);
   const artHeight = w * original.h / original.w;
   const textHeight = note ? note.lines.length * note.leading + 18 : 0;
   const hasArt = cells[index].length > 0;
   const contentHeight = (hasArt ? artHeight : 0) + textHeight;
   rowItems.push({index, x:col*w, y, w, label, note, artHeight, textHeight, hasArt, contentHeight});
  }
  const labelHeight = Math.max(58, ...rowItems.map(c => c.label.lines.length * c.label.leading + 12));
  const bodyHeight = Math.max(...rowItems.map(c => Math.max(c.artHeight,c.contentHeight)));
  for (const c of rowItems) {
   const inset = (bodyHeight - c.contentHeight) / 2;
   c.labelHeight = labelHeight;
   c.h = labelHeight + bodyHeight;
   c.artTop = labelHeight + (c.hasArt ? inset : (bodyHeight - c.artHeight)/2);
   c.noteTop = labelHeight + inset + (c.hasArt ? c.artHeight : 0);
   items.push(c);
  }
  y += labelHeight + bodyHeight;
 }
 return {width, height:y, titleHeight, heading, items};
}

function styleText(el, block, layout) {
 el.textContent = block.lines.join('\n');
 el.style.fontFamily = fontFamily;
 el.style.fontWeight = String(block.weight);
 el.style.fontSize = (block.size / layout.width * 100) + 'cqw';
 el.style.lineHeight = (block.leading / layout.width * 100) + 'cqw';
}

function openSettings() {
 $('sheetName').value = sheetTitle; $('cellCount').value = visibleCount;
 updateStepper(); $('settingsDialog').showModal();
}
function updateStepper() {
 const n = $('cellCount').valueAsNumber;
 $('decrease').disabled = n <= 1; $('increase').disabled = n >= maxCells;
}
$('settings').onclick = $('sheetHeading').onclick = openSettings;
$('cellCount').oninput = updateStepper;
for (const [id, step] of [['decrease', -1], ['increase', 1]]) {
 $(id).onclick = () => { $('cellCount').value = Math.min(maxCells, Math.max(1, ($('cellCount').valueAsNumber || 1) + step)); updateStepper(); };
}
$('sheetForm').onsubmit = e => {
 e.preventDefault();
 const n = $('cellCount').valueAsNumber;
 if (!Number.isInteger(n) || n < 1 || n > maxCells) return;
 sheetTitle = $('sheetName').value; visibleCount = n;
 selected = Math.min(selected, visibleCount - 1); piece = cells[selected].length - 1;
 drawBoard(); save(true); $('settingsDialog').close();
};
$('itemName').oninput = () => { titles[selected] = $('itemName').value; drawBoard(); save(true); };
$('itemNote').oninput = () => { notes[selected] = $('itemNote').value; drawBoard(); save(true); };

const presets = [
 {name:'决斗手记', title:defaultSheetTitle, labels:defaultTitles},
 {name:'年终总结', title:'我的 2026 年度总结', labels:[
  '年度关键词','最难忘的一件事','最想重来的一天','今年最大的变化','最满意的决定',
  '最想感谢的人','今年学会的事','最骄傲的坚持','最难熬的时刻','最治愈的瞬间',
  '年度最爱单曲','年度最爱影视','年度最爱游戏','待得最多的地方','最值得的一笔花费',
  '最想再去一次的地方','最舍不得删的照片','最想分享的一句话','今年最大的遗憾','想对明年的自己说']},
 {name:'最喜欢的歌', title:'我的年度心动歌单', labels:[
  '年度最爱单曲','循环最多的歌','最惊喜的新歌','最爱的老歌','最爱的电影配乐',
  '最喜欢的前奏','最喜欢的副歌','最喜欢的歌词','最爱的现场版本','最喜欢的翻唱',
  '通勤必听','雨天想听','深夜单曲','运动时听','适合旅行',
  '让我振作的歌','让我落泪的歌','和朋友一起唱','想分享给你的歌','跨年想听的歌']},
 {name:'最讨厌的角色', title:'那些让我想吐槽的角色', labels:[
  '最讨厌的角色','最气人的反派','最让人失望的主角','最不想遇见的对手','最难忍的队友',
  '最爱甩锅','最会说谎','最爱打断别人','最不守承诺','最爱抢功劳',
  '最让人无语的决定','最难原谅的背叛','最想跳过的出场','最想反驳的台词','最糟糕的搭档',
  '最浪费设定的角色','最想重写的角色','一开始很喜欢','越看越生气','演得最让人恨']},
 {name:'最喜欢的角色', title:'我的宝藏角色图鉴', labels:[
  '本命角色','最心动的初遇','最可靠的队长','最治愈的角色','最有魅力的反派',
  '最喜欢的主角','最喜欢的配角','最佳拍档','最想做朋友','最想并肩冒险',
  '最佳造型','最喜欢的声线','最独特的能力','最佳登场','最动人的台词',
  '成长最明显','最令人心疼','最想看番外','最惊喜的反转','永远会记得']},
 {name:'游戏回顾', title:'我的年度游戏回顾', labels:[
  '年度游戏','玩得最久','最佳独立游戏','最惊喜的新作','最爱的老游戏',
  '最爱的主角','最强对手','最佳队友','最难忘的关卡','最有趣的支线',
  '最美的场景','最爱的原声','最爽的操作','最难的成就','最难忘的结局',
  '最佳联机时刻','最想推荐给朋友','最想重新体验','还在等的续作','明年想玩']},
 {name:'影视片单', title:'我的年度观影片单', labels:[
  '年度最爱','最爱的电影','最爱的剧集','最爱的动画','最惊喜的冷门作品',
  '最佳开场','最佳结尾','最佳配乐','最美的一幕','最喜欢的对白',
  '最佳主角','最佳配角','最难忘的反派','最佳搭档','最爱的群像',
  '让我笑出声','让我流泪','最想二刷','最想安利','期待的续集']}
];
const presetSelect = $('preset');
presetSelect.add(new Option('当前草稿', 'current'));
presets.forEach((preset, i) => presetSelect.add(new Option(preset.name, String(i))));
function openBulkEditor() {
 presetSelect.value='current'; $('bulkTitle').value=sheetTitle; $('bulkAngle').value='';
 const rows=$('bulkRows'); rows.replaceChildren();
 for(let i=0;i<visibleCount;i++){
  const row=document.createElement('div'); row.className='bulkRow';
  const number=document.createElement('span');number.className='rowNumber';number.textContent=String(i+1).padStart(2,'0');
  const title=document.createElement('input'),note=document.createElement('textarea');
  title.className='bulkItemTitle';title.value=titles[i];title.placeholder='项目标题';
  note.className='bulkItemNote';note.value=notes[i];note.rows=1;note.placeholder='格内文字';
  title.setAttribute('aria-label','第 '+(i+1)+' 格项目标题');note.setAttribute('aria-label','第 '+(i+1)+' 格内文字');
  row.append(number,title,note);rows.append(row);
 }
 $('bulkDialog').showModal();document.querySelector('.bulkScroll').scrollTop=0;
}
$('bulkEdit').onclick=openBulkEditor;
presetSelect.onchange=()=>{
 const preset=presets[presetSelect.value];
 $('bulkTitle').value=preset ? preset.title : sheetTitle;
 const labels=preset ? preset.labels : titles;
 document.querySelectorAll('.bulkItemTitle').forEach((input,i)=>input.value=labels[i]);
};
$('bulkForm').onsubmit=e=>{
 e.preventDefault();
 sheetTitle=$('bulkTitle').value;
 document.querySelectorAll('.bulkItemTitle').forEach((input,i)=>titles[i]=input.value);
 document.querySelectorAll('.bulkItemNote').forEach((input,i)=>notes[i]=input.value);
 const angle=$('bulkAngle').valueAsNumber, applyRotation=Number.isFinite(angle);
 if(applyRotation)cells.slice(0,visibleCount).forEach(list=>list.forEach(p=>{p.angle=angle%360}));
 drawBoard();save(!applyRotation);$('bulkDialog').close();toast('已更新 '+visibleCount+' 个项目');
};

const icons = {blank:'<path d="M14 2H5v20h14V7l-5-5Zm0 0v6h5M8 13h8m-4-4v8"/>',reset:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',settings:'<path d="M3 7h6m4 0h8M3 17h9m4 0h5"/><circle cx="11" cy="7" r="2"/><circle cx="14" cy="17" r="2"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 0 1 5 .6c0 1.8-2.5 2.1-2.5 4M12 17h.01"/>',grid:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 10h18M10 10v11"/>',eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',layers:'<path d="m12 3 10 5-10 5L2 8l10-5Zm-9 10 9 5 9-5M3 17l9 5 9-5"/>',cloud:'<path d="M6 18a5 5 0 0 1-1-9 7 7 0 0 1 13-1 5 5 0 0 1 1 10"/><path d="m8 15 3 3 5-6"/>',images:'<rect x="6" y="3" width="15" height="15" rx="2"/><path d="m7 15 5-5 3 3 2-2 4 4M3 7v13a1 1 0 0 0 1 1h13"/><circle cx="16" cy="7" r="1"/>',upload:'<path d="M12 16V3m-5 5 5-5 5 5M3 16v4h18v-4"/>',plus:'<path d="M12 5v14M5 12h14"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>'};
function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const sampleCards = [[168,243,'card-0.png'],[168,247,'card-1.png'],[167,243,'card-2.png'],[170,246,'card-3.png'],[171,247,'card-4.png'],[165,242,'card-5.png'],null,[150,226,'card-7.png'],[161,235,'card-8.png']];
// A null slot keeps every remaining sample's id stable, so saved drafts still point at the same art.
const samples = sampleCards.reduce((list,card,i)=>{if(!card)return list;const [w,h,file]=card;list.push({id:'s'+i,src:asset(file),name:'示例卡图 '+(list.length+1),w,h});return list;},[]);
let uploads=[], cells=titles.map(()=>[]), selected=0, piece=-1, tab='sample', pickerTarget=null, db=null;
let noticeTimer, resetBackup = null, importGeneration = 0;
function toast(message){
 const el=$('toast'); (document.querySelector('dialog[open]')||document.body).append(el);
 el.textContent=message; el.classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.classList.remove('show'),2500);
}
const byId=id=>samples.find(a=>a.id===id)||uploads.find(a=>a.id===id);
function area(i){
 const col=i%5,row=Math.floor(i/5),xs=[9,251,493,735,977,1217],rs=[[142,392],[453,704],[765,1015],[1076,1327]];
 return {x:xs[col],y:rs[row][0],w:(col===4?1217:xs[col+1]-3)-xs[col],h:rs[row][1]-rs[row][0]};
}
function placement(el,p){
 el.style.transform=p.angle ? 'rotate('+p.angle+'deg)' : '';
 el.style.left=(p.x*100)+'%';el.style.top=(p.y*100)+'%';el.style.width=(p.w*100)+'%';el.style.height=(p.h*100)+'%';
}
function imageEl(a){const img=new Image();img.src=a.src;img.alt=a.name;return img}
const narrowBoard = matchMedia('(max-width: 560px)');
narrowBoard.addEventListener('change', () => drawBoard());
function drawBoard(){
 const grid = $('grid'), heading = $('sheetHeading');
 const layout = sheetLayout(narrowBoard.matches ? 2 : 5);
 const gridHeight = layout.height - layout.titleHeight;
 heading.closest('.paper').style.maxWidth = layout.width + 'px';
 styleText(heading, layout.heading, layout);
 if (!sheetTitle.trim()) { heading.textContent = '点击填写表格标题'; heading.classList.add('emptyTitle'); }
 else heading.classList.remove('emptyTitle');
 heading.style.aspectRatio = layout.width + '/' + layout.titleHeight;
 grid.replaceChildren(); grid.style.aspectRatio = layout.width + '/' + gridHeight;
 layout.items.forEach(c => {
  const i = c.index, list = cells[i];
  const b = document.createElement('button');
  b.className = 'cell' + (selected === i ? ' selected' : '');
  b.setAttribute('aria-label','编辑第 '+(i+1)+' 格 '+titles[i]+'，已放入 '+list.length+' 张图片');
  b.title='编辑「'+(titles[i] || '第 '+(i+1)+' 格')+'」';
  Object.assign(b.style, {left:c.x/layout.width*100+'%',top:(c.y-layout.titleHeight)/gridHeight*100+'%',width:c.w/layout.width*100+'%',height:c.h/gridHeight*100+'%'});
  const label = document.createElement('span'); label.className = 'ctitle';
  styleText(label,c.label,layout); label.style.height = c.labelHeight/c.h*100+'%';
  const slot = document.createElement('span'); slot.className = 'slot';
  slot.style.top = c.artTop/c.h*100+'%'; slot.style.height = c.artHeight/c.h*100+'%';
  if(!list.length && !c.note){const ph=document.createElement('span');ph.className='placeholder';ph.innerHTML=icon('plus');slot.append(ph)}
  list.forEach(p=>{const a=byId(p.id);if(!a)return;const img=imageEl(a);img.draggable=false;placement(img,p);slot.append(img)});
  b.append(label,slot);
  if(c.note){
   const caption=document.createElement('span');caption.className='caption';
   styleText(caption,c.note,layout);
   caption.style.top=c.noteTop/c.h*100+'%';caption.style.height=c.textHeight/c.h*100+'%';
   b.append(caption);
  }
  b.onclick=()=>openEditor(i);
  dropOn(b,async dt=>{selected=i;const id=dt.getData('application/x-dueljournal');if(byId(id))addImages(i,[id]);else {drawBoard();await importFiles(dt.files,i)}});
  grid.append(b);
 });
 $('count').textContent=layout.items.filter(c=>c.hasArt || c.note).length;
 $('total').textContent=visibleCount;
}
function dropOn(el,fn){
 const relevant=dt=>dt&&(Array.from(dt.types).some(t=>t==='Files'||t==='application/x-dueljournal'));
 el.ondragover=e=>{if(relevant(e.dataTransfer)){e.preventDefault();el.classList.add('dragover')}};
 el.ondragleave=e=>{if(!el.contains(e.relatedTarget))el.classList.remove('dragover')};
 el.ondrop=e=>{if(!relevant(e.dataTransfer))return;e.preventDefault();e.stopPropagation();el.classList.remove('dragover');fn(e.dataTransfer)};
}
function renderGallery(id,items){
 const el=$(id);el.replaceChildren();
 if(!items.length){const p=document.createElement('p');p.className='empty';p.textContent='上传后，卡图会显示在这里。';el.append(p)}
 items.forEach(a=>{const b=document.createElement('button');b.title='添加'+a.name;b.setAttribute('aria-label','添加'+a.name);const img=imageEl(a);img.draggable=false;b.draggable=true;b.ondragstart=e=>{e.dataTransfer.setData('application/x-dueljournal',a.id);e.dataTransfer.effectAllowed='copy'};b.append(img);b.onclick=()=>addImages(selected,[a.id]);el.append(b)});
}
function drawLibrary(){
 $('sampleTab').setAttribute('aria-selected',tab==='sample');$('userTab').setAttribute('aria-selected',tab==='user');$('assetCount').textContent=uploads.length;
 renderGallery('gallery',tab==='sample'?samples:uploads);if($('editor').open)renderGallery('editGallery',[...uploads,...samples]);
}
function fit(i,id,maxW,maxH){
 const a=byId(id),rect=area(i);const ratio=(a.h/a.w)*(rect.w/rect.h);
 const w=Math.min(maxW,maxH/ratio);return {id,w,h:w*ratio,x:0,y:0};
}
function arrange(i){
 const list=cells[i],n=list.length;if(!n)return;
 const cols=Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols);
 list.forEach((p,j)=>{const f=fit(i,p.id,.98/cols,.985/rows);const row=Math.floor(j/cols),inRow=Math.min(cols,n-row*cols);
 Object.assign(p,f,{x:(j%cols+(cols-inRow)/2+.5)/cols-f.w/2,y:(row+.5)/rows-f.h/2})});
}
function addImages(i,ids){
 if(!ids.length)return;
 // Keep hand-positioned collages intact. A fresh layout arranges itself until moved.
 const manual=cells[i].some(p=>p.manual);
 for(const id of ids){const f=fit(i,id,.95,.98);f.x=(1-f.w)/2;f.y=(1-f.h)/2;cells[i].push(f)}
 if(!manual)arrange(i);
 if(selected===i)piece=cells[i].length-1;
 changed();if(!$('editor').open)toast('已添加到「'+titles[i]+'」');
}
function changed(){drawBoard();if($('editor').open)drawStage();save()}
function save(settingsOnly = false){
 if (resetBackup) {
  resetBackup = null; $('undoReset').hidden = true; $('resetSheet').disabled = false;
 }
 if(!db){$('saved').textContent='当前草稿仅在本页保留';return}
 try{
 const tx=db.transaction('draft','readwrite'), store=tx.objectStore('draft');
 store.put({sheetTitle,visibleCount,titles,notes},draftKey('settings'));
 if(!settingsOnly)store.put({uploads,cells},draftKey('current'));
 $('saved').innerHTML=icon('cloud')+' 保存中';
 tx.oncomplete=()=>{$('saved').innerHTML=icon('cloud')+' 已保存到本机'};
 tx.onabort=tx.onerror=()=>{$('saved').textContent='保存失败，请及时导出'};
 }catch{$('saved').textContent='保存失败，请及时导出'}
}
function resultOf(request) {
 return new Promise((resolve,reject)=>{
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
}
async function init(){
 try{
  const open=indexedDB.open('duel-journal-2026',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('draft');
  db=await resultOf(open);
  const store=db.transaction('draft').objectStore('draft');
  const [draft,settings]=await Promise.all([resultOf(store.get(draftKey('current'))),resultOf(store.get(draftKey('settings')))]);
  if(draft && Array.isArray(draft.uploads) && draft.cells?.length===maxCells && draft.cells.every(Array.isArray)){
   uploads=draft.uploads; cells=draft.cells;
  }
  if(settings){
   if(typeof settings.sheetTitle==='string')sheetTitle=settings.sheetTitle;
   if(Number.isInteger(settings.visibleCount) && settings.visibleCount>=1 && settings.visibleCount<=maxCells)visibleCount=settings.visibleCount;
   if(Array.isArray(settings.titles))titles=initialTitles.map((s,i)=>typeof settings.titles[i]==='string'?settings.titles[i]:s);
   if(Array.isArray(settings.notes))notes=defaultTitles.map((_,i)=>typeof settings.notes[i]==='string'?settings.notes[i]:'');
  }
  if(draft||settings)$('saved').innerHTML=icon('cloud')+' 已保存到本机';
  cells=cells.map(list=>list.filter(p=>byId(p.id)));
 }catch{$('saved').textContent='当前草稿仅在本页保留'}
 drawBoard();drawLibrary();$('resetSheet').disabled=false;
}
function loadImage(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=src})}
async function importFiles(files,target){
 const generation = importGeneration, pending = [];
 let failures=0;
 for(const file of Array.from(files)){
 let url;
 try{if(!file.type.startsWith('image/')&&file.type!=='')throw Error();url=URL.createObjectURL(file);
 const img=await loadImage(url),factor=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*factor));canvas.height=Math.max(1,Math.round(img.naturalHeight*factor));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
 const id='u'+Date.now().toString(36)+Math.random().toString(36).slice(2);pending.push({id,src:canvas.toDataURL('image/webp',.93),name:file.name||'粘贴的图片',w:canvas.width,h:canvas.height});
 }catch{failures++}finally{if(url)URL.revokeObjectURL(url)}
 }
 if(generation!==importGeneration)return;
 const ids=pending.map(a=>a.id);
 uploads=pending.reverse().concat(uploads);
 if(ids.length){tab='user';drawLibrary();if(target!==null)addImages(target,ids);else save()}
 toast((ids.length?'已'+(target===null?'导入素材库':'添加到格子')+' '+ids.length+' 张图片':'没有可读取的图片')+(failures?'，'+failures+' 个文件无法读取':''));
}
function pick(target){pickerTarget=target;$('files').value='';$('files').click()}
$('files').onchange=e=>importFiles(e.target.files,pickerTarget);
$('uploadZone').onclick=()=>pick(null);$('editUpload').onclick=()=>pick(selected);
dropOn($('uploadZone'),dt=>{if(dt.files.length)importFiles(dt.files,null)});
dropOn($('stage'),dt=>{const id=dt.getData('application/x-dueljournal');if(byId(id))addImages(selected,[id]);else importFiles(dt.files,selected)});
document.addEventListener('paste',e=>{
 if(document.querySelector('dialog[open]')&&!$('editor').open)return;
 const files=Array.from(e.clipboardData?.items||[]).filter(x=>x.kind==='file'&&x.type.startsWith('image/')).map(x=>x.getAsFile()).filter(Boolean);
 if(files.length){e.preventDefault();importFiles(files,selected)}
});
for(const el of ['dragover','drop'])document.addEventListener(el,e=>{if(Array.from(e.dataTransfer?.types||[]).includes('Files'))e.preventDefault()});
$('sampleTab').onclick=()=>{tab='sample';drawLibrary()};$('userTab').onclick=()=>{tab='user';drawLibrary()};
function openEditor(i){
 selected=i;piece=cells[i].length-1;drawBoard();$('editNum').textContent='格子 '+String(i+1).padStart(2,'0')+' / '+visibleCount;$('itemName').value=titles[i];$('itemNote').value=notes[i];$('editor').showModal();drawStage();drawLibrary();
}
function controls(){
 const p=cells[selected][piece];for(const id of ['scale','rotation','front','remove'])$(id).disabled=!p;$('tidy').disabled=!cells[selected].length;
 $('rotation').value=p ? (p.angle || 0) : '';
 if(p){const base=fit(selected,p.id,.98,.985);$('scale').value=Math.round(p.w/base.w*100)}
}
function drawStage(){
 const stage=$('stage');stage.replaceChildren();if(!cells[selected].length){const span=document.createElement('span');span.textContent='上传、粘贴或从素材库选择卡图';stage.append(span)}
 cells[selected].forEach((p,j)=>{
 const card=document.createElement('div');card.className='stagePiece';card.classList.toggle('chosen',j===piece);
 const img=imageEl(byId(p.id));img.draggable=false;card.append(img);
 for(const corner of ['nw','ne','sw','se']){
  const handle=document.createElement('span');handle.className='rotateCorner '+corner;handle.title='拖动旋转';card.append(handle);
 }
 placement(card,p); stage.append(card);
 card.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;
  e.preventDefault();piece=j;stage.querySelectorAll('.stagePiece').forEach((node,k)=>node.classList.toggle('chosen',k===piece));controls();
  const rotate=e.target.classList.contains('rotateCorner');
  const bounds=card.getBoundingClientRect(), cx=bounds.left+bounds.width/2, cy=bounds.top+bounds.height/2;
  const startAngle=Math.atan2(e.clientY-cy,e.clientX-cx), initial=p.angle||0;
  const startX=e.clientX,startY=e.clientY,ox=p.x,oy=p.y;
  card.setPointerCapture(e.pointerId); card.classList.toggle('turning',rotate);
  card.onpointermove=m=>{
   if(m.pointerId!==e.pointerId)return;
   if(rotate){
    const delta=Math.atan2(m.clientY-cy,m.clientX-cx)-startAngle;
    p.angle=(Math.round(initial+delta*180/Math.PI)+720)%360; $('rotation').value=p.angle;
   }else{
    p.x=Math.min(.97,Math.max(.03-p.w,ox+(m.clientX-startX)/stage.clientWidth));
    p.y=Math.min(.97,Math.max(.03-p.h,oy+(m.clientY-startY)/stage.clientHeight));p.manual=true;
   }
   placement(card,p);
  };
  card.onlostpointercapture=()=>{card.onpointermove=null;card.classList.remove('turning');drawBoard();save()};
 };
 });controls();
}
$('rotation').oninput=()=>{
 const p=cells[selected][piece], angle=$('rotation').valueAsNumber;
 if(!p||!Number.isInteger(angle)||angle<0||angle>360)return;
 p.angle=angle%360;placement($('stage').querySelectorAll('.stagePiece')[piece],p);drawBoard();save();
};
$('rotation').onchange=controls;
$('scale').oninput=()=>{const p=cells[selected][piece];if(!p)return;const f=fit(selected,p.id,.98,.985),k=Number($('scale').value)/100,dx=p.x+p.w/2,dy=p.y+p.h/2;p.w=f.w*k;p.h=f.h*k;p.x=Math.min(.97,Math.max(.03-p.w,dx-p.w/2));p.y=Math.min(.97,Math.max(.03-p.h,dy-p.h/2));p.manual=true;drawStage();drawBoard()};$('scale').onchange=()=>save();
$('remove').onclick=()=>{cells[selected].splice(piece,1);piece=cells[selected].length-1;changed()};
$('front').onclick=()=>{const list=cells[selected];list.push(list.splice(piece,1)[0]);piece=list.length-1;changed()};
$('tidy').onclick=()=>{cells[selected].forEach(p=>delete p.manual);arrange(selected);changed()};
function drawTextBlock(ctx, block, x, centerY) {
 ctx.fillStyle = '#17283b';
 ctx.font = block.weight + ' ' + block.size + 'px ' + fontFamily;
 ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
 const firstY = centerY - (block.lines.length - 1) * block.leading / 2;
 block.lines.forEach((line, n) => ctx.fillText(line, x, firstY + n * block.leading));
}
function drawCards(ctx, r, list, loaded) {
 ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.w,r.h);ctx.clip();
 for(const p of list){
  const w=p.w*r.w,h=p.h*r.h,x=r.x+p.x*r.w,y=r.y+p.y*r.h;
  if(!p.angle){ctx.drawImage(loaded.get(p.id),x,y,w,h);continue}
  ctx.save();ctx.translate(x+w/2,y+h/2);ctx.rotate(p.angle*Math.PI/180);
  ctx.drawImage(loaded.get(p.id),-w/2,-h/2,w,h);ctx.restore();
 }
 ctx.restore();
}
async function makePNG(sheet = currentSheet()){
 const {sheetTitle, visibleCount, titles, notes, cells}=sheet;
 const snapshot=cells.slice(0,visibleCount).map(list=>list.map(p=>({...p})));
 const original = visibleCount===maxCells && sheetTitle===defaultSheetTitle && titles.every((s,i)=>s===defaultTitles[i]) && notes.every(s=>!s.trim());
 const layout=sheetLayout(5,sheet);
 const width=original ? 1226 : layout.width+16, height=original ? 1336 : Math.ceil(layout.height)+16;
 const scale=Math.min(2452/width, 8192/height);
 const canvas=document.createElement('canvas');canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
 const ctx=canvas.getContext('2d');ctx.scale(canvas.width/width,canvas.height/height);
 const unique=[...new Set(snapshot.flat().map(p=>p.id))];
 const loaded=new Map(await Promise.all(unique.map(async id=>[id,await loadImage(byId(id).src)])));
 if(original){
  ctx.drawImage(await loadImage(asset('template.jpg')),0,0,1226,1336);
  snapshot.forEach((list,i)=>drawCards(ctx,area(i),list,loaded));
 }else{
  ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.translate(8,8);
  drawTextBlock(ctx,layout.heading,layout.width/2,layout.titleHeight/2);
  ctx.strokeStyle='#202832';ctx.lineWidth=1.6;
  for(const c of layout.items){
   if(c.hasArt)drawCards(ctx,{x:c.x+1,y:c.y+c.artTop+1,w:c.w-2,h:c.artHeight-2},snapshot[c.index],loaded);
   drawTextBlock(ctx,c.label,c.x+c.w/2,c.y+c.labelHeight/2);
   if(c.note)drawTextBlock(ctx,c.note,c.x+c.w/2,c.y+c.noteTop+c.textHeight/2);
   ctx.strokeRect(c.x,c.y,c.w,c.h);
   ctx.beginPath();ctx.moveTo(c.x,c.y+c.labelHeight);ctx.lineTo(c.x+c.w,c.y+c.labelHeight);ctx.stroke();
  }
  ctx.lineWidth=2.4;ctx.strokeRect(0,0,layout.width,layout.height);
 }
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error()),'image/png'));
}
let previewURL=null;
async function showPreview(){
 const b=$('preview');b.disabled=true;try{const blob=await makePNG();if(previewURL)URL.revokeObjectURL(previewURL);previewURL=URL.createObjectURL(blob);$('viewImg').src=previewURL;$('viewerTitle').textContent='成品预览';$('viewExport').hidden=false;$('viewer').showModal()}catch{toast('预览生成失败，请重试')}finally{b.disabled=false}
}
async function downloadSheet(button, sheet, filename) {
 button.disabled=true;
 try {
  const url=URL.createObjectURL(await makePNG(sheet)), a=document.createElement('a');
  a.href=url; a.download=filename+'.png'; document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000); toast('PNG 已生成');
 } catch {toast('图片导出失败，请重试')} finally {button.disabled=false}
}
function download(e) {
 const filename=sheetTitle.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').slice(0,100) || '空白表格';
 return downloadSheet(e.currentTarget, currentSheet(), filename);
}

function restoreWorkspace(state) {
 ++importGeneration;
 ({sheetTitle,visibleCount,titles,notes,cells,uploads,tab,selected,piece}=state);
 pickerTarget=null; $('files').value='';
 drawBoard(); drawLibrary(); save();
}
$('resetSheet').onclick=()=>{
 const previous={...currentSheet(),uploads,tab,selected,piece};
 restoreWorkspace({...emptySheet(initialCount,initialTitle,initialTitles),uploads:[],tab:'sample',selected:0,piece:-1});
 resetBackup=previous; $('undoReset').hidden=false; $('resetSheet').disabled=true;
 $('undoReset').focus({preventScroll:true}); toast('已恢复初始状态，可撤销本次重置');
};
$('undoReset').onclick=()=>{
 if(!resetBackup)return;
 restoreWorkspace(resetBackup);
 $('resetSheet').focus({preventScroll:true}); toast('已恢复重置前的草稿');
};

$('newBlank').onclick=()=>{
 $('blankCount').value=maxCells; $('blankDialog').showModal();
};
$('blankForm').onsubmit=e=>{
 e.preventDefault();
 const n=$('blankCount').valueAsNumber;
 if(!$('blankForm').reportValidity())return;
 const sheet=emptySheet(n,'',Array(maxCells).fill(''));
 downloadSheet($('blankDownload'),sheet,'空白表格-'+n+'格');
};
$('editBlank').onclick=e=>{
 if(!$('blankForm').reportValidity()){e.preventDefault();return}
 const url=new URL(location.href);
 url.hash=new URLSearchParams({blank:crypto.randomUUID(),count:String($('blankCount').valueAsNumber)}).toString();
 e.currentTarget.href=url.href;
 $('blankDialog').close();
};
$('preview').onclick=showPreview;$('export').onclick=download;$('viewExport').onclick=download;
document.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>{$('viewerTitle').textContent='成品示例';$('viewExport').hidden=true;$('viewImg').src=asset('example.jpg');$('viewer').showModal()});
$('help').onclick=()=>$('instructions').showModal();$('workspaceNav').onclick=()=>document.querySelector('.boardpanel').scrollIntoView({behavior:'smooth'});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d=>{d.addEventListener('click',e=>{const r=d.getBoundingClientRect();if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()});d.addEventListener('close',()=>{if(d.id==='viewer'&&previewURL){URL.revokeObjectURL(previewURL);previewURL=null}document.body.append($('toast'));if(d.id==='editor')document.querySelector('.cell.selected')?.focus({preventScroll:true})})});
init();

