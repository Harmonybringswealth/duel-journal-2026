'use strict';
const $ = id => document.getElementById(id);
const asset = name => (window.embeddedAssets || {})[name] || 'assets/' + name;
const titles = [
 '年初玩的牌組','年底玩的牌組','最常玩的牌組','最喜歡的今年新卡','最喜歡的頻道',
 '主觀最有潛力的卡','正在等降價的卡','最想放寬限制的卡','最想禁止的卡','最不想遇上的卡',
 '今年卡圖最美的卡','卡包開出最貴的卡','買過最貴的卡','買了但沒用到的卡','想買但沒買的卡',
 '組過最奇葩的牌組','組過最強的牌組','強度最噁心的牌組','主觀最討厭的牌組','最希望強化的牌組'
];
const icons = {help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 0 1 5 .6c0 1.8-2.5 2.1-2.5 4M12 17h.01"/>',grid:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 10h18M10 10v11"/>',eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',layers:'<path d="m12 3 10 5-10 5L2 8l10-5Zm-9 10 9 5 9-5M3 17l9 5 9-5"/>',cloud:'<path d="M6 18a5 5 0 0 1-1-9 7 7 0 0 1 13-1 5 5 0 0 1 1 10"/><path d="m8 15 3 3 5-6"/>',images:'<rect x="6" y="3" width="15" height="15" rx="2"/><path d="m7 15 5-5 3 3 2-2 4 4M3 7v13a1 1 0 0 0 1 1h13"/><circle cx="16" cy="7" r="1"/>',upload:'<path d="M12 16V3m-5 5 5-5 5 5M3 16v4h18v-4"/>',plus:'<path d="M12 5v14M5 12h14"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>'};
function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const samples = [[168,243],[168,247],[167,243],[170,246],[171,247],[165,242],[160,233],[150,226],[161,235]].map(([w,h],i)=>({id:'s'+i,src:asset('card-'+i+'.png'),name:'示例卡图 '+(i+1),w,h}));
let uploads=[], cells=titles.map(()=>[]), selected=0, piece=-1, tab='sample', pickerTarget=null, db=null;
let noticeTimer;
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
 el.style.left=(p.x*100)+'%';el.style.top=(p.y*100)+'%';el.style.width=(p.w*100)+'%';el.style.height=(p.h*100)+'%';
}
function imageEl(a){const img=new Image();img.src=a.src;img.alt=a.name;return img}
function drawBoard(){
 const grid=$('grid');grid.replaceChildren();
 cells.forEach((list,i)=>{
  const b=document.createElement('button');b.className='cell'+(selected===i?' selected':'');b.setAttribute('aria-label','编辑'+titles[i]+'，已放入 '+list.length+' 张图片');b.title='编辑「'+titles[i]+'」';
  const label=document.createElement('span');label.className='ctitle';label.textContent=titles[i];const slot=document.createElement('span');slot.className='slot';
  if(!list.length){const ph=document.createElement('span');ph.className='placeholder';ph.innerHTML=icon('plus');slot.append(ph)}
  list.forEach(p=>{const a=byId(p.id);if(!a)return;const img=imageEl(a);img.draggable=false;placement(img,p);slot.append(img)});
  b.append(label,slot);b.onclick=()=>openEditor(i);
  dropOn(b,async dt=>{selected=i;const id=dt.getData('application/x-dueljournal');if(byId(id))addImages(i,[id]);else {drawBoard();await importFiles(dt.files,i)}});
  grid.append(b);
 });
 $('count').textContent=cells.filter(list=>list.length).length;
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
function save(){
 if(!db){$('saved').textContent='当前草稿仅在本页保留';return}
 try{
 const tx=db.transaction('draft','readwrite');tx.objectStore('draft').put({uploads,cells},'current');
 $('saved').innerHTML=icon('cloud')+' 保存中';
 tx.oncomplete=()=>{$('saved').innerHTML=icon('cloud')+' 已保存到本机'};
 tx.onabort=tx.onerror=()=>{$('saved').textContent='保存失败，请及时导出'};
 }catch{$('saved').textContent='保存失败，请及时导出'}
}
async function init(){
 try{
 await new Promise((resolve,reject)=>{const r=indexedDB.open('duel-journal-2026',1);r.onupgradeneeded=()=>r.result.createObjectStore('draft');r.onerror=reject;r.onsuccess=()=>{db=r.result;const read=db.transaction('draft').objectStore('draft').get('current');read.onerror=reject;read.onsuccess=()=>{const d=read.result;if(d&&Array.isArray(d.uploads)&&d.cells?.length===20){uploads=d.uploads;cells=d.cells;$('saved').innerHTML=icon('cloud')+' 已保存到本机'}resolve()}}});
 }catch{$('saved').textContent='当前草稿仅在本页保留'}
 drawBoard();drawLibrary();
}
function loadImage(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=src})}
async function importFiles(files,target){
 const ids=[];let failures=0;
 for(const file of Array.from(files)){
 let url;
 try{if(!file.type.startsWith('image/')&&file.type!=='')throw Error();url=URL.createObjectURL(file);
 const img=await loadImage(url),factor=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*factor));canvas.height=Math.max(1,Math.round(img.naturalHeight*factor));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
 const id='u'+Date.now().toString(36)+Math.random().toString(36).slice(2);uploads.unshift({id,src:canvas.toDataURL('image/webp',.93),name:file.name||'粘贴的图片',w:canvas.width,h:canvas.height});ids.push(id);
 }catch{failures++}finally{if(url)URL.revokeObjectURL(url)}
 }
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
 selected=i;piece=cells[i].length-1;drawBoard();$('editNum').textContent='格子 '+String(i+1).padStart(2,'0')+' / 20';$('editTitle').textContent=titles[i];$('editor').showModal();drawStage();drawLibrary();
}
function controls(){
 const p=cells[selected][piece];for(const id of ['scale','front','remove'])$(id).disabled=!p;$('tidy').disabled=!cells[selected].length;
 if(p){const base=fit(selected,p.id,.98,.985);$('scale').value=Math.round(p.w/base.w*100)}
}
function drawStage(){
 const stage=$('stage');stage.replaceChildren();if(!cells[selected].length){const span=document.createElement('span');span.textContent='上传、粘贴或从素材库选择卡图';stage.append(span)}
 cells[selected].forEach((p,j)=>{
 const img=imageEl(byId(p.id));img.draggable=false;img.classList.toggle('chosen',j===piece);placement(img,p);stage.append(img);
 img.onpointerdown=e=>{
 if(e.button!==0)return;
 e.preventDefault();piece=j;stage.querySelectorAll('img').forEach((node,k)=>node.classList.toggle('chosen',k===piece));controls();img.setPointerCapture(e.pointerId);
 const box=stage.getBoundingClientRect(),startX=e.clientX,startY=e.clientY,ox=p.x,oy=p.y;
 img.onpointermove=m=>{if(m.pointerId!==e.pointerId)return;p.x=Math.min(.97,Math.max(.03-p.w,ox+(m.clientX-startX)/box.width));p.y=Math.min(.97,Math.max(.03-p.h,oy+(m.clientY-startY)/box.height));p.manual=true;placement(img,p)};
 img.onlostpointercapture=()=>{img.onpointermove=null;drawBoard();save()};
 };
 });controls();
}
$('scale').oninput=()=>{const p=cells[selected][piece];if(!p)return;const f=fit(selected,p.id,.98,.985),k=Number($('scale').value)/100,dx=p.x+p.w/2,dy=p.y+p.h/2;p.w=f.w*k;p.h=f.h*k;p.x=Math.min(.97,Math.max(.03-p.w,dx-p.w/2));p.y=Math.min(.97,Math.max(.03-p.h,dy-p.h/2));p.manual=true;drawStage();drawBoard()};$('scale').onchange=save;
$('remove').onclick=()=>{cells[selected].splice(piece,1);piece=cells[selected].length-1;changed()};
$('front').onclick=()=>{const list=cells[selected];list.push(list.splice(piece,1)[0]);piece=list.length-1;changed()};
$('tidy').onclick=()=>{cells[selected].forEach(p=>delete p.manual);arrange(selected);changed()};
async function makePNG(){
 const snapshot=cells.map(list=>list.map(p=>({...p})));const canvas=document.createElement('canvas');canvas.width=2452;canvas.height=2672;const ctx=canvas.getContext('2d');ctx.scale(2,2);
 ctx.drawImage(await loadImage(asset('template.jpg')),0,0,1226,1336);const unique=[...new Set(snapshot.flat().map(p=>p.id))];const loaded=new Map(await Promise.all(unique.map(async id=>[id,await loadImage(byId(id).src)])));
 snapshot.forEach((list,i)=>{const r=area(i);ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.w,r.h);ctx.clip();for(const p of list){ctx.drawImage(loaded.get(p.id),r.x+p.x*r.w,r.y+p.y*r.h,p.w*r.w,p.h*r.h)}ctx.restore()});
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error()),'image/png'));
}
let previewURL=null;
async function showPreview(){
 const b=$('preview');b.disabled=true;try{const blob=await makePNG();if(previewURL)URL.revokeObjectURL(previewURL);previewURL=URL.createObjectURL(blob);$('viewImg').src=previewURL;$('viewerTitle').textContent='成品预览';$('viewExport').hidden=false;$('viewer').showModal()}catch{toast('预览生成失败，请重试')}finally{b.disabled=false}
}
async function download(e){
 const button=e.currentTarget;button.disabled=true;
 try{const url=URL.createObjectURL(await makePNG());const a=document.createElement('a');a.href=url;a.download='2026年度个人OCG-MD总结.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);toast('PNG 已生成')}catch{toast('图片导出失败，请重试')}finally{button.disabled=false}
}
$('preview').onclick=showPreview;$('export').onclick=download;$('viewExport').onclick=download;
document.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>{$('viewerTitle').textContent='成品示例';$('viewExport').hidden=true;$('viewImg').src=asset('example.jpg');$('viewer').showModal()});
$('help').onclick=()=>$('instructions').showModal();$('workspaceNav').onclick=()=>document.querySelector('.boardpanel').scrollIntoView({behavior:'smooth'});
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d=>{d.addEventListener('click',e=>{const r=d.getBoundingClientRect();if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()});d.addEventListener('close',()=>{if(d.id==='viewer'&&previewURL){URL.revokeObjectURL(previewURL);previewURL=null}document.body.append($('toast'));if(d.id==='editor')document.querySelector('.cell.selected')?.focus({preventScroll:true})})});
init();

