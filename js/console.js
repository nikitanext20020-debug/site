const el = selector => document.querySelector(selector);
const range = el('.timeline input');
const toggle = el('#toggle');
const clips = [...document.querySelectorAll('[data-clip]')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width:740px)');
const scenes=[...document.querySelectorAll('.display .scene')];
const cut=8,duration=scenes.length*cut;
const descriptions=[
  'Один пост выходит по расписанию в Telegram и MAX',
  'Модель отвечает по вашим файлам без интернета',
  'Ассистент находит ответы в ваших документах',
  'Заявка попадает в таблицу и в Telegram',
  'Сайт ведёт от знакомства с услугой до заявки',
  'Обложка показывает идею ролика до первого клика',
  'Из отдельных кадров собираю цельный ролик'
];
const post = el('.sent p').textContent;
const reply = 'В пятницу, до 16:00. К макету нужно приложить две обложки.';
const clamp = x => Math.max(0, Math.min(1,x));
let position = reduced.matches ? 7 : 0;
let playing = !reduced.matches, inView = false, previous = -1, last = 0, raf;
const sky=el('.sky'),dial=el('.jog');
const desk=el('.deck'),montage=el('.splice video');
let previewPending=false,previewBlocked=false;
const faceDisplay=()=>document.dispatchEvent(new Event('look-at-screen'));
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
  const index=Math.min(scenes.length-1,Math.floor(position/cut)),t=position-cut*index;
  clips[index].style.setProperty('--part',t/cut);
  if (index !== previous) {
    if (previous !== -1) faceDisplay();
    previous=index;
    document.body.classList.toggle('night',index%2===1);
    clips.forEach((c,i)=>c.setAttribute('aria-pressed',String(i===index)));
    scenes.forEach((s,i)=>s.hidden=i!==index);
    const row=el('.clips-row');
    row.scrollLeft=clips[index].offsetLeft-clips[0].offsetLeft;
    if(index!==6)montage.pause();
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
  } else if(index===1){
    el('.silicon').style.setProperty('--phase',reduced.matches ? 0 : (t*45)%75);
    el('.offline').classList.toggle('cut',t>=2);
    el('.offline span').textContent=t>=2?'Нет интернета':'В сети';
    reveal(el('.answer'),(t-.55)/.3);
    type(el('.answer p'),reply,(t-.82)/4.85);
  } else drawExample(index,t);
}
function drawExample(index,t){
  const scene=scenes[index];
  if(index===2){
    scene.style.setProperty('--mark',clamp((t-.8)/1.8)*100+'%');
    const answer=el('.talk p+p');
    type(answer,'Да, если оформите заказ до 14:00.',(t-2)/3.2);
    reveal(answer,(t-1.6)/.3);reveal(el('.talk small'),(t-5)/.4);
  }
  if(index===3)[...scene.children].forEach((n,i)=>reveal(n,(t+.6-i*2)/.6,22));
  if(index===4)[...el('.preview-web').children].forEach((n,i)=>reveal(n,(t+.6-i*1.6)/.6,20));
  if(index===5)scene.style.setProperty('--mark',clamp((t-.65)/5)*100+'%');
  if(index===6){
    if(!montage.hasAttribute('src')&&inView){
      montage.muted=true;
      montage.src=mobile.matches?'videos/loops/home-sm.mp4':montage.dataset.src;
    }
    const time=Math.max(0,t-2.2);
    if(montage.readyState&&!montage.seeking&&Math.abs(montage.currentTime-time)>.18)montage.currentTime=time;
    scene.style.setProperty('--gap',(1-clamp(t/2))*6+'%');
    reveal(el('.splice div'),(2.6-t)/.55);
    reveal(montage,(t-2)/.6);
    if(!playing||t<=2||!inView)montage.pause();
    else if(montage.paused&&!previewPending&&!previewBlocked){
      previewPending=true;
      montage.play().catch(error=>{
        // A denied autoplay must not trigger a new play() on every frame.
        if(error.name==='NotAllowedError'&&previous===6){
          previewBlocked=true;playing=false;resume();
        }
      }).finally(()=>{previewPending=false});
    }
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
    if(position>=duration){playing=false;controls();montage.pause()}
  }

  last=now;
  if(playing) raf=requestAnimationFrame(tick);
}
function resume(){
  cancelAnimationFrame(raf);last=0;controls();
  if(!playing||!inView||document.hidden)montage.pause();
  if(inView&&!document.hidden)raf=requestAnimationFrame(tick);
}
function select(index){
  playing=!reduced.matches;
  previewBlocked=false;
  render(index*cut+(reduced.matches?7:0));
  resume();
}
clips.forEach((button,i)=>button.onclick=()=>select(i));

el('#next').onclick=()=>select((previous+1)%clips.length);
toggle.onclick=()=>{
  if(position===duration)render(0);
  if(!playing&&previous===6&&position>cut*6+2){
    previewBlocked=false;
    playing=true;
    render(position); // play inline within the tap, before the next animation frame
  }else playing=!playing;
  resume();
};
range.addEventListener('input',()=>{playing=false;render(+range.value);resume()});
range.addEventListener('pointerdown',()=>{playing=false;resume()});
el('.clips-row').addEventListener('pointerdown',event=>{
  if(event.pointerType!=="mouse"||Math.abs(event.clientX-el('#timeline-playhead').getBoundingClientRect().left)>12)return;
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
    e.preventDefault();select(Math.max(0,Math.min(clips.length-1,previous+(e.key==='PageUp'?-1:1))));
  }
});
document.addEventListener('visibilitychange',resume);
reduced.addEventListener('change',()=>select(previous));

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
  if(!drag?.moved || e.detail===0)select((previous+1)%clips.length);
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
}
el('#console').addEventListener('pointermove',follow);
drawTracks();render(position);controls();
function syncDesk(){
  const rect=desk.getBoundingClientRect();
  inView=rect.bottom>0&&rect.top<innerHeight;
  resume();
}
new IntersectionObserver(([entry])=>{
  inView=entry.isIntersecting;resume();
}).observe(desk);
addEventListener('pageshow',syncDesk);
syncDesk();

const track=el('.work-grid');
const board=el('#works .board');
const statusText=el('#works .works-count');
const [prevWork,nextWork]=document.querySelectorAll('.railcontrols button');
const plural=new Intl.PluralRules('ru');
const endings={one:'проект',few:'проекта',many:'проектов',other:'проекта'};
const projects=[...track.children].map(card=>({
  card, monitor:card.querySelector('.tv'), tags:[...card.querySelectorAll('.tags li')]
}));
const matchesTag=({tags},value)=>!value || tags.some(tag=>tag.textContent===value);
const visibleCards=()=>projects.filter(({card})=>!card.hidden);
let railFrame=0;

function updateRail(){
  railFrame=0;
  const left=track.scrollLeft;
  const width=track.clientWidth;
  prevWork.disabled=left<=1;
  nextWork.disabled=left+width>=track.scrollWidth-1;
  const bounds=visibleCards().map(({card,monitor})=>({
    monitor, x:card.offsetLeft-left, w:card.offsetWidth
  }));
  for (const {monitor,x,w} of bounds) {
    if(!w) continue;
    const bend=clamp((x+w-width)/w)-clamp(-x/w);
    monitor.style.setProperty('--bend',bend.toFixed(3));
    monitor.style.setProperty('--hinge',bend<0?'100%':'0%');
  }
}
function queueRail(){
  if(!railFrame) railFrame=requestAnimationFrame(updateRail);
}
function roll(direction){
  const cards=visibleCards();
  if(cards.length<2) return;
  const origin=cards[0].card.offsetLeft;
  const stops=cards.map(({card})=>card.offsetLeft-origin);
  const target=(direction>0?stops:stops.reverse()).find(x=>(x-track.scrollLeft)*direction>2);
  if(target!==undefined)track.scrollTo({left:target,behavior:reduced.matches?'auto':'smooth'});
}
prevWork.onclick=()=>roll(-1);
nextWork.onclick=()=>roll(1);
track.addEventListener('scroll',queueRail,{passive:true});
new ResizeObserver(queueRail).observe(track);

function selectProjects(value,animate){
  let count=0;
  for(const item of projects){
    item.card.hidden=!matchesTag(item,value);
    for(const tag of item.tags)tag.classList.toggle('on',tag.textContent===value);
    if(item.card.hidden) continue;
    if(animate && !reduced.matches){
      item.monitor.getAnimations().forEach(a=>a.cancel());
      item.monitor.animate([{transform:'perspective(1100px) rotateY(-58deg)',opacity:0},{}],
        {duration:420,delay:count*48,fill:'backwards',easing:'cubic-bezier(.2,.75,.25,1)'});
    }
    count++;
  }
  statusText.textContent=value
    ? value+': '+count+' '+endings[plural.select(count)]+' из '+projects.length
    : 'Выберите клавишу, чтобы увидеть проекты с этим тегом.';
  track.scrollLeft=0;
  queueRail();
}
for(const radio of board.querySelectorAll('input')){
  radio.nextElementSibling.querySelector('small').textContent=projects.filter(p=>matchesTag(p,radio.value)).length;
}
board.addEventListener('change',e=>selectProjects(e.target.value,true));
board.parentElement.hidden=false;
el('.railcontrols').hidden=false;
selectProjects(board.querySelector(':checked').value,false);

function tilt(surface, container, xName, yName, scale){
  container.addEventListener('pointermove',event=>{
    if(reduced.matches || event.pointerType!=='mouse')return;
    const r=container.getBoundingClientRect();
    const x=clamp((event.clientX-r.left)/r.width);
    const y=clamp((event.clientY-r.top)/r.height);
    surface.style.setProperty(xName,(.5-y)*scale+'deg');
    surface.style.setProperty(yName,(x-.5)*scale+'deg');
    if(surface!==board){
      surface.style.setProperty('--gx',x*100+'%');
      surface.style.setProperty('--gy',y*100+'%');
    }
  },{passive:true});
  container.addEventListener('pointerleave',()=>{
    surface.style.removeProperty(xName);
    surface.style.removeProperty(yName);
  });
}
tilt(board,board.parentElement,'--bx','--bz',9);
for(const {monitor} of projects)tilt(monitor.querySelector('button'),monitor,'--rx','--ry',8);

// The landscape is below the fold. The CSS fallback stays visible until first paint.
const summit=el('.summit canvas');
const loadValley=new IntersectionObserver(([entry])=>{
  if(!entry.isIntersecting)return;
  loadValley.disconnect();
  import('./valley.js?v=1').then(m=>m.mountValley(summit)).catch(()=>{summit.hidden=true});
},{rootMargin:'500px'});
loadValley.observe(summit);

for(const row of document.querySelectorAll('.paths a')){
  row.onpointermove=e=>{
    const rect=row.getBoundingClientRect();
    row.style.setProperty('--x',(e.clientX-rect.x-rect.width*.5)*.24+'px');
    row.style.setProperty('--y',(e.clientY-rect.y-rect.height*.5)*.9+'px');
  };
}
