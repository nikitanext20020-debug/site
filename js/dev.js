const find=s=>document.querySelector(s);
const reel=find('#reel'), tube=find('.tube'), cabinet=find('.cabinet');
const buttons=[...document.querySelectorAll('.channels button')];
const projects=[...document.querySelectorAll('.promo')];
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const screen=find('#watch'), mode=find('#mode'), pause=find('#toggle-air');
let current=-1, visible=false, stopped=reduced.matches, scrubbing=false, timer, tick;
const segment=4.5;
reel.muted=true;

// Project the moving image onto the four corners of the supplied 815 x 601 CRT.
function fit(){
  const shell=find('.case');
  const w=shell.offsetWidth,h=shell.offsetHeight;
  const corners=[[159,144],[519,207],[497,497],[164,394]].map(([x,y])=>[x*w/815+shell.offsetLeft,y*h/601+shell.offsetTop]);
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=corners;
  const a=x1-x2,b=x3-x2,c=y1-y2,d=y3-y2;
  const x=x0-x1+x2-x3,y=y0-y1+y2-y3;
  const g=(x*d-b*y)/(a*d-b*c), k=(a*y-x*c)/(a*d-b*c);
  const W=tube.offsetWidth,H=tube.offsetHeight;
  tube.style.transform='matrix3d('+[(x1-x0+x1*g)/W,(y1-y0+y1*g)/W,0,g/W,
    (x3-x0+x3*k)/H,(y3-y0+y3*k)/H,0,k/H,0,0,1,0,x0,y0,0,1].join(',')+')';
}
new ResizeObserver(fit).observe(cabinet);fit();
function status(){
  const time=reel.currentTime;
  const n=Math.min(3,Math.floor(time/segment));
  if(n!==current){
    if(current!==-1&&!reduced.matches){
      tube.classList.remove('zap');void tube.offsetWidth;tube.classList.add('zap');
    }
    current=n;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
    const {title,video}=projects[n].dataset;
    find('#channel-no').textContent='CH 0'+(n+1);
    find('#channel-name').textContent=title;
    screen.dataset.title=title;screen.dataset.video=video;
    screen.setAttribute('aria-label','Смотреть '+title+' целиком');
  }
  tube.style.setProperty('--time',time/18);
  find('#counter').textContent='00:'+String(Math.floor(time)).padStart(2,'0');
}
function playback(){
  const playing=visible&&!document.hidden&&!stopped&&!scrubbing&&!find('dialog').open;
  if(playing&&reel.paused)reel.play().catch(e=>{if(e.name==='NotAllowedError'){stopped=true;playback()}});
  else if(!playing)reel.pause();
  mode.textContent=scrubbing?'▶▶':stopped?'Ⅱ':'▶';
  const label=stopped?'Воспроизвести':'Пауза';
  pause.textContent=stopped?'▶　Смотреть':'Ⅱ　Пауза';
  for(const key of [pause,find('#power'),find('#stop')])key.setAttribute('aria-label',label);
}
function channel(n){
  clearTimeout(timer);scrubbing=false;
  reel.currentTime=((n+4)%4)*segment;
  status();playback();
}
buttons.forEach((b,i)=>b.onclick=()=>channel(i));
find('#power').onclick=find('#stop').onclick=pause.onclick=()=>{stopped=!stopped;playback()};
find('#back').onclick=()=>channel(current-1);
find('#dial').onclick=find('#forward').onclick=()=>channel(current+1);
tube.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();channel(current+(e.key==='ArrowRight'?1:-1))}
});
reel.addEventListener('timeupdate',status);
reel.addEventListener('loadedmetadata',status);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;playback()},{threshold:.08}).observe(cabinet);
new MutationObserver(playback).observe(find('dialog'),{attributes:true,attributeFilter:['open']});
document.addEventListener('visibilitychange',playback);
reduced.onchange=()=>{stopped=reduced.matches;playback()};
const story=find('.broadcast');
let lastY=scrollY;
function scrub(){
  tick=0;
  if(reduced.matches||scrollY===lastY)return;
  const rect=story.getBoundingClientRect();
  const hold=rect.height-find('.on-air').offsetHeight;
  const reverse=scrollY<lastY;lastY=scrollY;
  if(stopped||!visible||hold<=0||rect.top>0||rect.top < -hold-35)return;
  if(!scrubbing){scrubbing=true;playback()}
  mode.textContent=reverse?'◀◀':'▶▶';
  reel.currentTime=Math.max(0,Math.min(17.92,-rect.top/hold*18));
  status();clearTimeout(timer);
  timer=setTimeout(()=>{scrubbing=false;playback()},300);
}
addEventListener('scroll',()=>{if(!tick)tick=requestAnimationFrame(scrub)},{passive:true});
cabinet.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||reduced.matches)return;
  const r=cabinet.getBoundingClientRect();
  cabinet.style.setProperty('--yaw',((e.clientX-r.left)/r.width-.5)*8+'deg');
  cabinet.style.setProperty('--pitch',(.5-(e.clientY-r.top)/r.height)*6+'deg');
});
cabinet.onpointerleave=()=>{cabinet.style.cssText=''};
status();playback();
