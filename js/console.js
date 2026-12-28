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
let app, head, mounted = false, turnStart = -5000, turnTime = 0, turning = false;
function faceDisplay(){
  if(!head || mobile.matches || reduced.matches || !inView || document.hidden)return;
  turnStart=performance.now();turnTime=0;
  if(!turning)app.play();
  turning=true;
}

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
  const index = Number(position >= cut), t = position - cut*index;
  if (index !== previous) {
    if (previous !== -1) faceDisplay();
    previous=index;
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
  // Avoid running the full Spline scene while the operator holds a pose.
  // Limit the angular step so slower GPUs still show the turn rather than skipping it.
  if(turning && now>=turnStart){
    turnTime+=Math.min(120,Math.max(0,now-(last||turnStart)));
    const k=clamp(turnTime/1450);
    head.rotation.y=-.12-.65*Math.sin(Math.PI*Math.pow(k,.72))**2;
    head.rotation.z=.06*Math.sin(k*Math.PI);
    app.requestRender();
    if(turnTime>1600){turning=false;app.stop()}
  }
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
el('#back').onclick=()=>select(1-previous);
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

const rig=el('.rig'), robot=el('.robot');
function sizeRig(){
  const scale=Math.min(robot.clientWidth/490,robot.clientHeight/475);
  rig.style.setProperty('--zoom',scale);
}
new ResizeObserver(sizeRig).observe(robot);
async function mount(){
  if(mobile.matches || reduced.matches || mounted || !inView) return;
  mounted=true;
  try {
    const {Application}=await import('https://unpkg.com/@splinetool/runtime@1.12.98/build/runtime.js');
    if(mobile.matches || reduced.matches){mounted=false;return}
    app=new Application(el('.rig canvas'),{renderOnDemand:true});
    await app.load('https://prod.spline.design/M50NBbEv2q-foOLT/scene.splinecode');
    // Original dev scene: the CTA is a separate 3D object. The HTML button now owns all input.
    for(const name of ['Rectangle','Group 2']) {
      const o=app.findObjectByName(name);if(o)o.visible=false;
    }
    app.setBackgroundColor('rgba(0,0,0,0)');
    head=app.findObjectByName('Robot');
    head.rotation.y=-.12;
    app.requestRender();
    sizeRig();
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(head && !turning)app.stop();
      syncRobot();
    }));
  } catch {
    robot.classList.remove('ready');
    head=null;app?.dispose();app=null;
  }
}
function syncRobot(){
  if(!app)return;
  const active=!document.hidden && inView && !mobile.matches && !reduced.matches;
  robot.classList.toggle('ready',active && !!head);
  if(!active){turning=false;app.stop()}
}
for(const media of [mobile,reduced])media.addEventListener('change',()=>{syncRobot();mount()});
document.addEventListener('visibilitychange',syncRobot);
drawTracks();render(position);controls();
new IntersectionObserver(([entry])=>{
  inView=entry.isIntersecting;resume();syncRobot();
  if(inView)requestAnimationFrame(mount);
}).observe(el('.deck'));
