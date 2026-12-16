'use strict';
const $ = id => document.getElementById(id);
const source = $('source'), view = $('view'), seek = $('seek');
const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
let reduced = motionQuery.matches;
let zh = navigator.language.startsWith('zh');
let data, error, active = -1, playing = !reduced, position = 0, previousEdit;
let animations = [], clockTrack, inView=true, raf=0, copyTimer;
const t = (en, cn) => zh ? cn : en;
const speed = () => parseFloat($('speed').value);
const duration = () => data.messages.length * 2000;
const dict = {
  project:['View on GitHub','在 GitHub 查看源码'],
  title:['Animate a project','把项目运行过程变成动画'],
  summary:['Describe a flow or paste a public GitHub URL. Edit the steps and export a looping SVG.','用几句话描述流程，或粘贴公开 GitHub 仓库地址。生成后可修改步骤、导出动画。'],
  prose:['Description','自然语言'], engine:['Generation method','生成方式'],
  rules:['Local rules','本地规则'], browser:['Browser AI','浏览器 AI'],
  generate:['Generate','生成动画'], sample:['Use sample','填入示例'], cancel:['Cancel','取消'],
  proof:['Check sources','查看每一步的依据'],
  expand:['Full screen','全屏演示'],collapse:['Leave full screen','退出全屏'],
  syntax:['Syntax','语法'], export:['Export SVG','导出 SVG'], example:['Example','示例'],
  cache:['Cache miss','缓存未命中'], agent:['AI tool call','AI 工具调用'], order:['Checkout · 中文','中文下单流程'],
  open:['Open file','打开文件'], save:['Save Mermaid source','保存 Mermaid 源码'],
  custom:['Custom','自定义'], undo:['Restore edit','恢复编辑'], log:['Messages','消息列表'],
  copy:['Copy Markdown','复制 Markdown'], close:['Close','关闭'],
  privacy:['Save your work before closing. Only GitHub mode fetches public files. Optional AI uses the selected model.','请在关闭页面前保存源码。GitHub 模式联网读取公开文件，选择 AI 时由所选模型处理输入。'],
  prev:['Previous step','上一步'], next:['Next step','下一步'], pause:['Pause','暂停'], play:['Play','播放'],
  still:['Save this step as SVG','保存当前步骤为静态 SVG'], speed:['Playback and export speed','播放与导出速度'], seek:['Seek','播放进度'],
  guide:['Start with sequenceDiagram. Use one message per line. A dashed arrow marks a dashed route. Give services readable names with “as”.','以 sequenceDiagram 开头，每行一条消息。虚线箭头会显示为虚线路径，使用 as 为服务命名。'],
  limits:['Up to 6 participants and 40 messages. Only linear flows are supported. Remove notes, loops and branches before importing.','最多支持 6 个参与者、40 条消息。仅支持线性流程，导入前请移除注释块、循环与分支。'],
  keys:['Use Space to play or pause, ← and → to step. Click any message to freeze that step. The camera saves a still SVG.','空格播放或暂停，左右方向键切换步骤。点击消息可停在该步，相机按钮可保存静态 SVG。']
};
const translations = {
  'Expected A->>B: message':'应为 A->>B: 消息',
  'Start with sequenceDiagram':'请以 sequenceDiagram 开头',
  'Duplicate participant':'参与者重复声明',
  'Use at most 6 participants':'最多 6 个参与者',
  'Use at most 40 messages':'最多 40 条消息',
  'Add a message':'请添加消息',
  'Name exceeds 24 characters':'名称超过 24 个字符',
  'Message exceeds 100 characters':'消息超过 100 个字符',
  'Invalid character':'存在无效字符'
};
function localize() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  $('language').textContent = zh ? 'EN' : '中文';
  for (const el of document.querySelectorAll('[data-i]')) el.textContent = t(...dict[el.dataset.i]);
  for (const el of document.querySelectorAll('[data-label]')) {
    el.title = t(...dict[el.dataset.label]);
    el.setAttribute('aria-label',el.title);
  }
  showStatus();
  updatePlay();
}

function showStatus() {
  $('status').className = error ? 'error' : '';
  if (error) {
    $('status').textContent = zh ? `第 ${error.line} 行 · ${translations[error.code] || error.code}` : error.message;
    view.textContent = t('Fix the source to resume playback.','请修正源码后继续播放。');
  } else if (data) {
    const n = data.nodes.length, m = data.messages.length;
    $('status').textContent = t(`${n} participants · ${m} messages`,`${n} 个参与者 · ${m} 条消息`);
  }
}

function updatePlay() {
  const label = playing && data ? 'pause' : 'play';
  $('toggle').title = t(...dict[label]);
  $('toggle').setAttribute('aria-label',$('toggle').title);
  $('glyph').setAttribute('d',label==='pause'?'M8 6v12M16 6v12':'M7 5l11 7-11 7Z');
}

function draw(time,seekTracks=true) {
  if (!data) return;
  position = (time + duration()) % duration();
  if (seekTracks) for (const anim of animations) anim.currentTime = position;
  seek.value = Math.round(position / duration() * 1000);
  const next = Math.floor(position/2000);
  if (next === active) return;
  const rows = $('rows').children;
  rows[active]?.removeAttribute('aria-current');
  active = next;
  rows[active].setAttribute('aria-current','true');
  const y = 16 + (data.messages[active].line-1)*27 - source.scrollTop;
  source.style.background = `linear-gradient(to bottom,transparent ${y}px,#fbefe9 ${y}px ${y+27}px,transparent ${y+27}px)`;
}

// The browser runs the SVG tracks together. Read a single clock for the
// transcript. Retiming every path on every frame is expensive on long flows.
function tick() {
  if (!clockTrack || !playing || document.hidden || !inView) return;
  draw(clockTrack.currentTime ?? position,false);
  raf=requestAnimationFrame(tick);
}
function syncTracks() {
  cancelAnimationFrame(raf);
  if (!data || !clockTrack) return;
  const run=playing && inView && !document.hidden;
  for (const anim of animations) {
    anim.playbackRate=speed();
    anim.currentTime=position;
    if (run) anim.play();
    else anim.pause();
  }
  if (run) raf=requestAnimationFrame(tick);
}
new IntersectionObserver(([entry])=>{
  inView=entry.isIntersecting;
  syncTracks();
}).observe(view);
document.addEventListener('visibilitychange',syncTracks);
$('speed').onchange=syncTracks;
motionQuery.addEventListener('change',event=>{
  reduced=event.matches;
  if(reduced) playing=false;
  const saved=position;
  load();
  draw(saved);
});

function load() {
  $('rows').replaceChildren();
  $('gutter').textContent = source.value.split('\n').map((_,i)=>i+1).join('\n');
  $('gutter').scrollTop = source.scrollTop;
  active = -1;
  animations = [];
  clockTrack=null;
  error = null;
  try {
    data = Sequence.parse(source.value);
  } catch (e) {
    if (!(e instanceof Sequence.SequenceError)) throw e;
    error = e;
    data = null;
    source.style.background = '';
    seek.value = 0;
  }
  view.classList.toggle('invalid',!!error);
  for (const el of document.querySelectorAll('.transport > *, #export, #copy')) el.disabled = !!error;
  showStatus();
  updatePlay();
  if (error) return;

  view.innerHTML = Sequence.render(data,{player:true});
  animations = view.getAnimations({subtree:true});
  clockTrack=animations.find(a=>a.animationName==='beamStep');
  const names = new Map(data.nodes.map(n=>[n.id,n.name]));
  data.messages.forEach((msg,i)=>{
    const button = document.createElement('button');
    button.className = 'message';
    const cells = {num:String(i+1).padStart(2,'0'),route:names.get(msg.from)+' → '+names.get(msg.to),body:msg.text};
    for (const [name,value] of Object.entries(cells)) {
      const cell = document.createElement('span');
      cell.className = name;
      cell.textContent = value;
      button.append(cell);
    }
    button.onclick = () => jump(i);
    $('rows').append(button);
  });
  draw(0);
  syncTracks();
}

function toggle() {
  if (!data) return;
  playing = !playing;
  syncTracks();
  updatePlay();
}
function jump(idx) {
  if (!data) return;
  playing = false;
  draw(idx*2000 + 900);
  syncTracks();
  updatePlay();
}
function replace(text, name) {
  document.dispatchEvent(new Event('sequencechange'));
  if ($('example').dataset.current === 'custom') previousEdit = source.value;
  source.value = text;
  source.scrollTop = source.scrollLeft = 0;
  $('example').value = $('example').dataset.current = name;
  $('undo').hidden = previousEdit === undefined;
  load();
}
function download(text, file, type) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text],{type}));
  link.download = file;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
$('example').onchange = e => replace(examples[e.target.value], e.target.value);
$('undo').onclick = () => {
  const edit = previousEdit;
  previousEdit = undefined;
  $('example').dataset.current = '';
  replace(edit,'custom');
};
source.oninput = () => {
  document.dispatchEvent(new Event('sequencechange'));
  $('example').value = $('example').dataset.current = 'custom';
  load();
};
source.onscroll = () => {
  $('gutter').scrollTop = source.scrollTop;
  if (data) {
    $('rows').children[active]?.removeAttribute('aria-current');
    active = -1;
    draw(position,false);
  }
};
$('toggle').onclick = toggle;
$('next').onclick = () => jump(active+1);
$('back').onclick = () => jump(active-1);
seek.oninput = () => {
  playing = false;
  draw(Math.min(duration()-1,Number(seek.value)*duration()/1000));
  syncTracks();
  updatePlay();
};
$('language').onclick = () => { zh = !zh; localize(); };
$('help').onclick = () => $('guide').showModal();
$('open').onclick = () => $('file').click();
$('file').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = '';
  if (file.size > 65536) return alert(t('Choose a file under 64 KiB.','请选择不超过 64 KiB 的文件。'));
  try { replace(await file.text(),'custom'); }
  catch { alert(t('Unable to read this file.','无法读取文件。')); }
};
$('save').onclick = () => download(source.value,'sequence.mmd','text/plain;charset=utf-8');
$('export').onclick = () => download(Sequence.render(data,{seconds:2/speed()}),'sequence.svg','image/svg+xml');
$('still').onclick = () => download(Sequence.render(data,{frame:active}),'step-'+(active+1)+'.svg','image/svg+xml');
$('copy').onclick = async () => {
  const md = '![Sequence diagram](./sequence.svg)';
  try {
    await navigator.clipboard.writeText(md);
    $('copy').textContent = t('Copied!','已复制');
    clearTimeout(copyTimer);
    copyTimer = setTimeout(()=>{ $('copy').textContent = t(...dict.copy); },2800);
  } catch {
    const field = $('markdown').querySelector('textarea');
    field.value = md;
    $('markdown').showModal();
    field.select();
  }
};
function showExpanded(on) {
  const button=$('expand');
  button.dataset.label=on?'collapse':'expand';
  button.title=t(...dict[button.dataset.label]);
  button.setAttribute('aria-label',button.title);
  button.setAttribute('aria-pressed',String(on));
  button.querySelector('path').setAttribute('d',on?
    'M4 9h5V4M20 9h-5V4M4 15h5v5m11-5h-5v5':'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5');
}
document.addEventListener('fullscreenchange',()=>showExpanded(document.fullscreenElement===$('player')));
$('expand').onclick=async()=>{
  const player=$('player');
  if(document.fullscreenElement) return document.exitFullscreen();
  if(player.classList.contains('expanded')) {
    player.classList.remove('expanded');
    return showExpanded(false);
  }
  try { await player.requestFullscreen(); }
  catch {
    player.classList.add('expanded');
    showExpanded(true);
  }
};
document.addEventListener('keydown', e => {
  if (e.key==='Escape' && $('player').classList.contains('expanded')) $('expand').click();
  if (e.target.closest('textarea,select,button,input,dialog,summary,a') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!['ArrowLeft','ArrowRight',' '].includes(e.key)) return;
  e.preventDefault();
  if (e.key===' ') toggle();
  else jump(active+(e.key==='ArrowRight'?1:-1));
});
localize();
const starter=location.hash.slice(1);
const initialExample=Object.hasOwn(examples,starter)?starter:'cache';
replace(examples[initialExample],initialExample);
