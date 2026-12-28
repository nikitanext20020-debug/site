const el = selector => document.querySelector(selector);
const range = el('.timeline input');
const toggle = el('#toggle');
const clips = [...document.querySelectorAll('[data-clip]')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width:740px)');
const duration = 16, cut = 8;
const descriptions = ['Один пост выходит по расписанию в Telegram и MAX','Модель отвечает по вашим файлам без интернета'];
const post = el('.sent p').textContent;
const reply = 'В пятницу, до 16:00. К макету нужно приложить две обложки.';
const clamp = x => Math.max(0, Math.min(1,x));
let position = reduced.matches ? 7 : 0;
let playing = !reduced.matches, inView = false, previous = -1, last = 0, raf;
// The Blender turntable is decoded only on desktop, after first paint.
const pilot=el('.robot img');
const sky=el('.sky');
const dial=el('.jog');
const frames=[pilot.src];
let gaze=0, lookAt=0, turnStart=-Infinity;
function loadPilot(){
  if(mobile.matches || reduced.matches || frames.length>1)return;
  for(let i=1;i<=10;i++){
    const image=new Image();
    image.src='images/console/face'+String(i).padStart(2,'0')+'.webp';
    frames.push(image);
  }
}
function faceDisplay(){
  if(!mobile.matches && !reduced.matches)turnStart=performance.now();
}
function pose(time){
  const angle=time-turnStart;
  const target=angle<1600 ? 10*Math.sin(Math.PI*clamp(angle/1600))**2 : lookAt;
  gaze+=.24*(target-gaze);
  const index=Math.max(0,Math.min(10,Math.round(gaze)));
  const frame=frames[index];
  if(index===0)pilot.src!==frames[0] && (pilot.src=frames[0]);
  else if(frame?.naturalWidth && pilot.src!==frame.src)pilot.src=frame.src;
  return angle<1600 || Math.abs(target-gaze)>.05;
}
function resetMotion(){
  if(mobile.matches||reduced.matches){
    gaze=lookAt=0;turnStart=-Infinity;pilot.src=frames[0];
    sky.style.removeProperty('--dx');sky.style.removeProperty('--dy');
  }else loadPilot();
}
for(const media of [mobile,reduced])media.addEventListener('change',resetMotion);

// Timebase and 24 fps counter adapted from the original editing desk, 634d304.
function formatClock(value) {
  const total = Math.max(0, Math.floor(value || 0));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
function timecode(progress) {
  // Calculate current timecode
  const currentSecs = progress * duration;
  const totalMillis = currentSecs * 1000;
  const frames = Math.floor((totalMillis / 1000) * 24) % 24;
  const secs = Math.floor(totalMillis / 1000) % 60;
  const mins = Math.floor(totalMillis / 60000) % 60;
  const hrs = Math.floor(totalMillis / 3600000);

  const pad = n => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

function type(node, text, amount) {
  const part = text.slice(0, Math.floor(clamp(amount)*text.length));
  if (node.textContent !== part) node.textContent = part;
}
function reveal(node, amount, dy=12) {
  const progress = reduced.matches ? Number(amount>=.5) : clamp(amount);
  node.style.opacity = progress;
  node.style.transform = 'translateY('+((1-progress)*dy)+'px)';
}
function render(value) {
  position = Math.max(0,Math.min(duration,value));
  range.value = position;
  dial.style.setProperty('--turn',position*45+'deg');
  const index = Number(position >= cut), t = position - cut*index;
  if (index !== previous) {
    if (previous !== -1) faceDisplay();
    previous=index;
    document.body.classList.toggle('night',!!index);
    clips.forEach((c,i)=>c.setAttribute('aria-pressed',String(i===index)));
    el('.bots').hidden=!!index; el('.local').hidden=!index;
    el('.benefit span').textContent=descriptions[index];
    el('#discuss').href='https://t.me/pythonvoin?text='+encodeURIComponent('Здравствуйте! Интересует: '+clips[index].textContent.trim());
  }
  el('#timeline-playhead').style.left=position/duration*100+'%';
  el('#monitor-timecode').textContent=timecode(position/duration);
  el('#elapsed').textContent=formatClock(position)+' / '+formatClock(duration);
  range.setAttribute('aria-valuetext',clips[index].textContent.trim()+', '+formatClock(position));
  if(!index){
    type(el('#post'),post,(t+.4)/3.2);
    el('.message i').hidden=t>=2.8;
    el('#send-state').textContent=t<2.8?'Черновик':t<4.2?'В очереди':'Отправка…';
    reveal(el('.composer'),(4.95-t)/.32,-18);
    el('.sent').style.opacity=t>=4.8?'1':'0';
    reveal(el('.sent>div:first-child'),(t-4.8)/.36,20);
    reveal(el('.sent>div:last-child'),(t-5.22)/.36,20);
    el('.composer').setAttribute('aria-hidden',String(t>=4.8));
    el('.sent').setAttribute('aria-hidden',String(t<4.8));
  } else {
    el('.silicon').style.setProperty('--phase',reduced.matches ? 0 : (t*45)%75);
    el('.offline').classList.toggle('cut',t>=2);
    el('.offline span').textContent=t>=2?'Нет интернета':'В сети';
    reveal(el('.answer'),(t-.55)/.3);
    type(el('.answer p'),reply,(t-.82)/4.85);
  }
}
function controls(){
  toggle.setAttribute('aria-label',playing?'Пауза':position===duration?'Повторить':'Воспроизвести');
  el('#toggle use').setAttribute('href',playing?'#pause':'#play');
}
function tick(now){
  if (!inView || document.hidden) return;
  if(playing){
    if(last)render(position+Math.max(0,now-last)/1000);
    if(position>=duration){playing=false;controls()}
  }
  const turning=pose(now);
  last=now;
  if(playing || turning) raf=requestAnimationFrame(tick);
}
function resume(){
  cancelAnimationFrame(raf);last=0;controls();
  if(inView&&!document.hidden)raf=requestAnimationFrame(tick);
}
function select(index){
  render(index*cut+(reduced.matches?7:0));
  playing=!reduced.matches;
  resume();
}
clips.forEach((button,i)=>button.onclick=()=>select(i));

el('#next').onclick=()=>select(1-previous);
toggle.onclick=()=>{
  if(position===duration)render(0);
  playing=!playing;resume();
};
range.addEventListener('input',()=>{playing=false;render(+range.value);resume()});
range.addEventListener('pointerdown',()=>{playing=false;resume()});
el('.clips-row').addEventListener('pointerdown',event=>{
  if(Math.abs(event.clientX-el('#timeline-playhead').getBoundingClientRect().left)>12)return;
  const start=event.clientX, row=event.currentTarget;
  const seek=e=>{
    if(Math.abs(e.clientX-start)<4 && !row.hasPointerCapture(e.pointerId))return;
    row.setPointerCapture(e.pointerId);
    const rect=row.getBoundingClientRect();
    playing=false;
    render(duration*(e.clientX-rect.left)/rect.width);resume();
  };
  const end=()=>{
    window.removeEventListener('pointermove',seek);
    window.removeEventListener('pointerup',end);
    window.removeEventListener('pointercancel',end);
  };
  window.addEventListener('pointermove',seek);
  window.addEventListener('pointerup',end);
  window.addEventListener('pointercancel',end);
});
range.addEventListener('keydown',e=>{
  if(e.key==='PageUp'||e.key==='PageDown'){
    e.preventDefault();select(e.key==='PageUp'?0:1);
  }
});
document.addEventListener('visibilitychange',resume);
reduced.addEventListener('change',()=>{playing=false;render(previous*cut+7);resume()});

function drawTracks(){
  document.querySelectorAll('.wave').forEach((wave,j)=>{
    wave.setAttribute('viewBox','0 0 240 44');wave.setAttribute('preserveAspectRatio','none');
    let d='';
    for(let i=0;i<80;i++){
      const h=2+Math.abs(Math.sin(i*.18+j)*Math.cos(i*.51)*18);
      d+='M'+(3*i)+' '+(22-h)+'v'+2*h;
    }
    wave.innerHTML='<path d="'+d+'"/>';
  });
  const circuit=el('.circuit');
  const traces=[];
  for(let quadrant=0;quadrant<4;quadrant++)for(let i=-7;i<=7;i++){
    const y=i*12, len=124+Math.abs(i*11)%72;
    const edge=y+(i<0?-1:1)*(34+Math.abs(i)*3);
    traces.push('<g transform="rotate('+quadrant*90+')" opacity="'+(.25+(i+7)%4*.16)+'"><path d="M56 '+y+'H'+len+'L'+(len+Math.abs(edge-y))+' '+edge+'H300"/><circle cx="'+len+'" cy="'+y+'" r="3" fill="currentColor"/></g>');
  }
  circuit.innerHTML='<g transform="translate(250 215) scale(1 .66) rotate(45)">'+traces.join('')+'</g>';
}


let drag=null;
dial.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  dial.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,time:position,moved:false};
});
dial.addEventListener('pointermove',e=>{
  if(!drag)return;
  const delta=e.clientX-drag.x+drag.y-e.clientY;
  if(!drag.moved && Math.abs(delta)<4)return;
  drag.moved=true;
  playing=false;render(drag.time+delta/10);resume();
});
dial.onpointercancel=()=>{drag=null};
dial.onclick=e=>{
  if(!drag?.moved || e.detail===0)select(1-previous);
  drag=null;
};
dial.onkeydown=e=>{
  if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
  e.preventDefault();playing=false;render(position+(e.key==='ArrowRight' ? .5 : -.5));resume();
};
function follow(e){
  if(mobile.matches||reduced.matches||!inView)return;
  const x=e.clientX/innerWidth-.5, y=e.clientY/innerHeight-.5;
  sky.style.setProperty('--dx',(-x*16)+'px');
  sky.style.setProperty('--dy',(-y*10)+'px');
  lookAt=e.target.closest('.operator')?0:clamp(.24-x)*8;
  if(!playing){cancelAnimationFrame(raf);raf=requestAnimationFrame(tick)}
}
el('#console').addEventListener('pointermove',follow);
el('#console').addEventListener('pointerleave',()=>{lookAt=0;if(!playing)resume()});
drawTracks();render(position);controls();
new IntersectionObserver(([entry])=>{
  inView=entry.isIntersecting;resume();
  if(inView)requestAnimationFrame(loadPilot);
}).observe(el('.deck'));

// Short mechanical clicks are synthesized only after explicit opt-in.
let audio;
const sound=el('.audio');
function tap(strength=1){
  if(!audio||sound.getAttribute('aria-pressed')!=='true')return;
  const length=Math.floor(audio.sampleRate*.055);
  const buffer=audio.createBuffer(1,length,audio.sampleRate), data=buffer.getChannelData(0);
  for(let i=0;i<length;i++){
    const t=i/audio.sampleRate;
    data[i]=strength*(.15*Math.sin(t*1980)+.07*(Math.random()*2-1))*Math.exp(-t*112);
  }
  const effect=audio.createBufferSource();
  effect.buffer=buffer;effect.connect(audio.destination);effect.start();
}
sound.onclick=()=>{
  const enabled=sound.getAttribute('aria-pressed')!=='true';
  if(enabled){audio??=new AudioContext();audio.resume()}
  sound.setAttribute('aria-pressed',String(enabled));
  sound.title=enabled?'Выключить звуки пульта':'Включить звуки пульта';
  tap();
};
el('.deck').addEventListener('click',e=>{if(e.target.closest('button'))tap()});
const track=el('.work-grid');
const [prevWork,nextWork]=document.querySelectorAll('.railcontrols button');
function updateRail(){
  prevWork.disabled=track.scrollLeft<2;
  nextWork.disabled=track.scrollLeft+track.clientWidth>=track.scrollWidth-2;
}
function roll(direction){
  const step=track.children[1].offsetLeft-track.children[0].offsetLeft;
  track.scrollBy({left:step*direction,behavior:reduced.matches?'auto':'smooth'});
  tap();
}
prevWork.onclick=()=>roll(-1);
nextWork.onclick=()=>roll(1);
track.addEventListener('scroll',updateRail,{passive:true});
new ResizeObserver(updateRail).observe(track);
updateRail();
