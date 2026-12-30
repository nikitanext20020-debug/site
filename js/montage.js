import {levels} from './levels.js?v=nik4';
const get=id=>document.getElementById(id);
const monitorVideo=get('monitor-video'),screenContainer=get('monitor-screen-container');
const fullscreenBtn=get('expand'),muteBtn=get('mute'),play=get('main-play');
const timelineTrack=get('seek'),timelineDuration=get('length'),timecodeDisplay=get('stamp');
const wave=document.querySelector('.wave-track');
let activeClip=null,raf;
function updatePlayheadVisuals(progress,duration){
  const value=Math.min(1,Math.max(0,progress||0));
  timelineTrack.value=value*1000;
  timelineTrack.setAttribute('aria-valuetext',formatClock(value*duration)+' из '+formatClock(duration));
  wave.style.setProperty('--played',value*100+'%');
  // Calculate current timecode
const currentSecs = progress * duration;
const totalMillis = currentSecs * 1000;
const frames = Math.floor((totalMillis / 1000) * 24) % 24;
const secs = Math.floor(totalMillis / 1000) % 60;
const mins = Math.floor(totalMillis / 60000) % 60;
const hrs = Math.floor(totalMillis / 3600000);

const pad = n => String(n).padStart(2, '0');
timecodeDisplay.textContent = `${pad(hrs)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

// Fullscreen controls and timebase from the 634d304 editing desk.
const fsBack = document.getElementById('fs-back');
const fsControls = document.getElementById('fs-controls');
const fsPlay = document.getElementById('fs-play');
const fsMute = document.getElementById('fs-mute');
const fsPlaySvg = document.getElementById('fs-play-svg');
const fsPauseSvg = document.getElementById('fs-pause-svg');
const fsSoundSvg = document.getElementById('fs-sound-svg');
const fsMutedSvg = document.getElementById('fs-muted-svg');
const fsProgress = document.getElementById('fs-progress');
const fsProgressFill = document.getElementById('fs-progress-fill');
const fsTime = document.getElementById('fs-time');

let pseudoFS = false;          // CSS fallback active
let fsHistoryPushed = false;   // one history entry so Back closes the player
let fsSavedScrollY = 0;
let fsHideTimer = null;

function isPlayerFullscreen() {
  return document.fullscreenElement === screenContainer || document.webkitFullscreenElement === screenContainer || pseudoFS;
}

function showFsControls() {
  fsControls.classList.remove('fs-controls-hidden');
  clearTimeout(fsHideTimer);
  fsHideTimer = setTimeout(() => {
    if (isPlayerFullscreen() && !monitorVideo.paused) {
      fsControls.classList.add('fs-controls-hidden');
    }
  }, 3000);
}

function updateFullscreenState() {
  const fs = isPlayerFullscreen();
  screenContainer.classList.toggle('is-fs', fs);
  fullscreenBtn.setAttribute('aria-label', fs ? 'Выйти из полноэкранного режима' : 'Открыть видео на весь экран');
  fullscreenBtn.setAttribute('aria-pressed', String(fs));
  fullscreenBtn.title = fs ? 'Выйти из полного экрана' : 'На весь экран';
  fullscreenBtn.querySelector('path').setAttribute('d', fs
    ? 'M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z'  // compress
    : 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zm-3-12v2h3v3h2V5h-5z'); // expand
  if (fs) {
    syncFsControls();
    showFsControls();
  } else {
    clearTimeout(fsHideTimer);
    fsControls.classList.remove('fs-controls-hidden');
    // Return focus to the toggle so keyboard users are not lost.
    fullscreenBtn.focus({ preventScroll: true });
  }
}

function enterPseudoFS() {
  fsSavedScrollY = window.scrollY;
  pseudoFS = true;
  screenContainer.classList.add('is-pseudo-fullscreen');
  document.body.classList.add('fs-scroll-lock');
  // One history entry so the system Back button closes the player
  // instead of leaving the page. Never pushed more than once.
  if (!fsHistoryPushed) {
    history.pushState({ fsPlayer: true }, '');
    fsHistoryPushed = true;
  }
  updateFullscreenState();
}

function exitPseudoFS(fromPopstate) {
  if (!pseudoFS) return;
  pseudoFS = false;
  screenContainer.classList.remove('is-pseudo-fullscreen');
  document.body.classList.remove('fs-scroll-lock');
  window.scrollTo(0, fsSavedScrollY);
  if (fsHistoryPushed && !fromPopstate) {
    fsHistoryPushed = false;
    history.back(); // consume our own entry; popstate guard sees pseudoFS=false
  } else {
    fsHistoryPushed = false;
  }
  updateFullscreenState();
}

async function toggleFullscreen() {
  if (!activeClip) return;
  try {
    if (document.fullscreenElement === screenContainer) {
      await document.exitFullscreen();
    } else if (document.webkitFullscreenElement === screenContainer && document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    } else if (pseudoFS) {
      exitPseudoFS(false);
    } else if (document.fullscreenEnabled && screenContainer.requestFullscreen) {
      await screenContainer.requestFullscreen();
    } else if (document.webkitFullscreenEnabled && screenContainer.webkitRequestFullscreen) {
      screenContainer.webkitRequestFullscreen();
    } else {
      enterPseudoFS(); // iPhone Safari path
    }
  } catch (error) {
    // requestFullscreen rejected (e.g. iPadOS quirk) — CSS fallback.
    if (!isPlayerFullscreen()) enterPseudoFS();
  }
}

fullscreenBtn.addEventListener('click', toggleFullscreen);
fsBack.addEventListener('click', toggleFullscreen);

document.addEventListener('fullscreenchange', updateFullscreenState);
document.addEventListener('webkitfullscreenchange', updateFullscreenState);
function fullscreenFailed(){
  if(!isPlayerFullscreen())enterPseudoFS();
}
screenContainer.addEventListener('fullscreenerror',fullscreenFailed);
screenContainer.addEventListener('webkitfullscreenerror',fullscreenFailed);

// Escape closes the CSS fallback (native fullscreen handles Esc itself).
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && pseudoFS) exitPseudoFS(false);
});

// System Back button closes the CSS fallback instead of leaving the page.
window.addEventListener('popstate', () => {
  if (pseudoFS) {
    fsHistoryPushed = false;
    exitPseudoFS(true);
  }
});

// --- Fullscreen control bar wiring (same video element, state preserved) ---
function syncFsControls() {
  const paused = monitorVideo.paused;
  fsPlaySvg.classList.toggle('hidden', !paused);
  fsPauseSvg.classList.toggle('hidden', paused);
  fsPlay.setAttribute('aria-label', paused ? 'Воспроизвести видео' : 'Поставить видео на паузу');
  const muted = monitorVideo.muted;
  fsSoundSvg.classList.toggle('hidden', muted);
  fsMutedSvg.classList.toggle('hidden', !muted);
  fsMute.setAttribute('aria-label', muted ? 'Включить звук' : 'Выключить звук');
}

fsPlay.addEventListener('click', () => {
  toggle();
  showFsControls();
});

fsMute.addEventListener('click', () => {
  muteBtn.click(); // reuse main handler so desk + fullscreen stay in sync
  syncFsControls();
  showFsControls();
});

function seekFromEvent(e) {
  const rect = fsProgress.getBoundingClientRect();
  const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
  const percent = Math.max(0, Math.min(1, x / rect.width));
  const duration = monitorVideo.duration || (activeClip && activeClip.duration) || 0;
  if (duration) monitorVideo.currentTime = percent * duration;
}
fsProgress.addEventListener('click', (e) => { seekFromEvent(e); showFsControls(); });
fsProgress.addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  const delta = e.key === 'ArrowLeft' ? -5 : 5;
  monitorVideo.currentTime = Math.max(0, monitorVideo.currentTime + delta);
  showFsControls();
});

monitorVideo.addEventListener('timeupdate', () => {
  if (!isPlayerFullscreen()) return;
  const duration = monitorVideo.duration || (activeClip && activeClip.duration) || 0;
  const pct = duration ? (monitorVideo.currentTime / duration) * 100 : 0;
  fsProgressFill.style.width = pct + '%';
  fsProgress.setAttribute('aria-valuenow', String(Math.round(pct)));
  fsTime.textContent = formatClock(monitorVideo.currentTime) + ' / ' + formatClock(duration);
});

monitorVideo.addEventListener('play', syncFsControls);
monitorVideo.addEventListener('pause', syncFsControls);

// Tapping the video toggles play/pause and re-reveals the control bar
// (a tap never exits fullscreen — exit is via back button / Esc / toggle).
monitorVideo.addEventListener('click', () => {
  if (!isPlayerFullscreen()) return;
  toggle();
  showFsControls();
});
screenContainer.addEventListener('touchstart', () => {
  if (isPlayerFullscreen()) showFsControls();
}, { passive: true });
screenContainer.addEventListener('mousemove', () => {
  if (isPlayerFullscreen()) showFsControls();
});

monitorVideo.addEventListener('loadedmetadata', () => {
  if (!activeClip) return;
  const duration = Number.isFinite(monitorVideo.duration) ? monitorVideo.duration : activeClip.duration;
  timelineDuration.textContent = formatClock(duration);
  updatePlayheadVisuals(0, duration);
});
function formatClock(value) {
  const total = Math.max(0, Math.floor(value || 0));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
function syncDesk(){
  const duration=monitorVideo.duration||activeClip?.duration||0;
  updatePlayheadVisuals(duration?monitorVideo.currentTime/duration:0,duration);
  if(!monitorVideo.paused)raf=requestAnimationFrame(syncDesk);
}
function refresh(){
  cancelAnimationFrame(raf);
  const paused=monitorVideo.paused;
  play.textContent=paused?'▶':'Ⅱ';play.setAttribute('aria-label',paused?'Воспроизвести':'Пауза');
  get('center-play').hidden=!paused;
  syncDesk();
}
function toggle(){if(monitorVideo.paused)monitorVideo.play().catch(refresh);else monitorVideo.pause()}
get('center-play').onclick=play.onclick=toggle;
monitorVideo.onclick=()=>{if(!isPlayerFullscreen())toggle()};
muteBtn.onclick=()=>{
  monitorVideo.muted=!monitorVideo.muted;
  muteBtn.setAttribute('aria-label',monitorVideo.muted?'Включить звук':'Выключить звук');
  muteBtn.querySelector('.volume').setAttribute('d',monitorVideo.muted?'M16 9l6 6m-6 0 6-6':'M16 8Q20 12 16 16M19 5Q26 12 19 19');
};
for(const event of ['pause','play','seeked','ended'])monitorVideo.addEventListener(event,refresh);
timelineTrack.oninput=()=>{
  const seconds=timelineTrack.valueAsNumber/1000*(monitorVideo.duration||activeClip.duration);
  monitorVideo.currentTime=seconds;
  updatePlayheadVisuals(timelineTrack.valueAsNumber/1000,monitorVideo.duration||activeClip.duration);
};
function loadClip(clip,target,autoplay){
  const [length,peaks]=levels[clip.url]||[clip.duration||0,[]];
  activeClip={...clip,duration:length};
  monitorVideo.pause();
  const portrait=clip.aspect==='9:16'||clip.aspect==='720:950';
  const tag=clip.tag || (portrait?'Вертикальное видео':'Монтаж');
  screenContainer.classList.toggle('portrait',portrait);
  document.querySelector('.station').classList.toggle('vertical-clip',portrait);
  screenContainer.style.setProperty('--art','url("'+new URL(clip.poster||'',document.baseURI).href+'")');
  get('center-play').setAttribute('aria-label','Смотреть: '+clip.name);
  monitorVideo.setAttribute('aria-label',clip.name);
  const summary=document.querySelector('.screen-copy');
  summary.querySelector('span').textContent=tag;
  summary.querySelector('strong').textContent=clip.name;
  summary.querySelector('p').textContent=clip.description||'';
  const caption=document.querySelector('.clip-caption');
  caption.querySelector('strong').textContent=tag+' / '+clip.name;
  caption.querySelector('p').textContent=clip.description||'';
  caption.classList.toggle('vertical-caption',portrait);
  monitorVideo.poster=clip.poster||'';
  monitorVideo.src=clip.url;
  get('current').textContent=clip.name;
  timelineDuration.textContent=formatClock(length);
  updatePlayheadVisuals(0,length);
  wave.querySelector('svg').innerHTML='<path d="'+peaks.map((h,i)=>'M'+(4*i+2)+' '+(26-h)+'v'+(h*2+1)).join('')+'"/>';
  for(const b of get('clips').children)b.setAttribute('aria-pressed',String(b===target));
  if(autoplay)monitorVideo.play().catch(refresh);
}
const catalog=await window.nikCatalog;
const clips=catalog.montage_gallery;
document.querySelector('.library small').textContent=clips.length;
clips.forEach((clip,i)=>{
  const b=document.createElement('button');
  const img=new Image();img.alt='';img.loading='lazy';img.src=clip.poster||'videos/motion/desk.webp';
  const label=document.createElement('span');label.textContent=clip.name;
  const meta=document.createElement('small');meta.textContent=String(i+1).padStart(2,'0')+' / '+formatClock(levels[clip.url]?.[0]||clip.duration);
  label.append(meta);b.append(img,label);
  b.onclick=()=>selectClip(i);
  get('clips').append(b);
});
function selectClip(i,fromService=false){
  const rail=get('clips');
  const target=rail.children[i];
  loadClip(clips[i],target,true);
  const rect=target.getBoundingClientRect(), viewport=rail.getBoundingClientRect();
  if(rect.left<viewport.left||rect.right>viewport.right)
    rail.scrollLeft+=rect.left-viewport.left-10;
  if(rect.top<viewport.top||rect.bottom>viewport.bottom)
    rail.scrollTop+=rect.top-viewport.top-8;
  if(fromService){
    play.focus({preventScroll:true});
    document.querySelector('.station').scrollIntoView({block:'center',behavior:'instant'});
  }
}
function stepClip(delta){
  const i=clips.findIndex(clip=>clip.url===activeClip.url);
  selectClip((i+delta+clips.length)%clips.length);
}
get('prev-clip').onclick=()=>stepClip(-1);
get('next-clip').onclick=()=>stepClip(1);
get('services').addEventListener('click',event=>{
  const button=event.target.closest('button[data-example]');
  if(!button)return;
  const i=clips.findIndex(c=>c.id===button.dataset.example);
  if(i>=0)selectClip(i,true);
});
if(clips.length)loadClip(clips[0],get('clips').firstChild,false);
const still=matchMedia('(max-width:740px), (prefers-reduced-motion:reduce), (pointer:coarse)');
const visible=new IntersectionObserver(entries=>{
  for(const {target:v,isIntersecting} of entries){
    if(isIntersecting)v.parentElement.classList.add('in-frame');
    if(isIntersecting&&!still.matches&&v.dataset.src){
      if(!v.hasAttribute('src'))v.src=v.dataset.src;
      v.play().catch(()=>{});
    }else v.pause();
  }
});
catalog.services.filter(s=>s.category==='montage').forEach(service=>{
  const item=document.createElement('article');item.className='edit';
  const clip=clips.find(c=>c.id===service.example);
  const v=document.createElement('video');v.muted=true;v.playsInline=true;v.loop=true;v.preload='none';
  if(clip)v.poster=clip.poster;v.dataset.src=service.loop||'';v.setAttribute('aria-hidden','true');
  const name=document.createElement('h3');name.textContent=service.title;
  const description=document.createElement('p');description.textContent=service.description;
  const row=document.createElement('div');row.textContent=service.price;
  const a=document.createElement('a');a.textContent='Telegram ↗';
  a.href=document.querySelector('[data-tg]').href+'?text='+encodeURIComponent('Интересует: '+service.title);
  const actions=document.createElement('span');
  actions.className='contact-row';
  const request=document.querySelector('header [data-brief]').cloneNode(true);
  request.className='inline-brief';
  request.dataset.subject=service.title;
  actions.append(a,request);
  row.append(actions);
  if(clip){
    const sample=document.createElement('button');
    sample.className='sample';
    sample.dataset.example=clip.id;
    sample.textContent='▶　Смотреть пример';
    sample.setAttribute('aria-label','Смотреть пример: '+service.title);
    item.append(sample);
  }
  item.append(v,name,description,row);
  get('editing').append(item);
  if(service.loop)visible.observe(v);
});
still.onchange=()=>document.querySelectorAll('.edit video').forEach(v=>{visible.unobserve(v);visible.observe(v)});
const rack=document.querySelector('.rack');
function tilt(){
  if(!still.matches)rack.style.setProperty('--angle',-Math.min(10,scrollY/65)+'deg');
}
addEventListener('scroll',tilt,{passive:true});
