// Page-to-page cloud wipe. Links and history still work without JS.
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clouds=document.createElement('div');
clouds.className='flight';
clouds.innerHTML='<i></i><i></i>';
clouds.setAttribute('aria-hidden','true');
document.body.append(clouds);
const key='nik-flight';
try{
  const landed=Number(sessionStorage.getItem(key));
  sessionStorage.removeItem(key);
  if(!reduced.matches && Date.now()-landed<5000)clouds.classList.add('landing');
}catch{}
addEventListener('pageshow',e=>{if(e.persisted)clouds.className='flight'});
let leaving=false;
addEventListener('pagehide',()=>{leaving=false;clouds.className='flight'});
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]');
  if(!a||reduced.matches||a.target||a.hasAttribute('download')||e.defaultPrevented||e.button||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
  const u=new URL(a.href);
  if(a.getAttribute('href').startsWith('#'))return;
  if(u.origin!==location.origin||(u.pathname===location.pathname&&u.search===location.search)||!/(\/|\/(index|dev|design|montage)\.html)$/.test(u.pathname))return;
  e.preventDefault();
  if(leaving)return;
  leaving=true;
  clouds.className='flight departing';
  setTimeout(()=>{
    try{sessionStorage.setItem(key,Date.now())}catch{}
    location.assign(u.href);
    setTimeout(()=>{leaving=false;clouds.className='flight'},1600);
  },440);
});
const bank=document.querySelector('.bank');
if(bank&&!reduced.matches){
  const shift=()=>bank.style.setProperty('--shift',Math.min(1,Math.max(0,scrollY/innerHeight))+'');
  addEventListener('scroll',shift,{passive:true});shift();
}

// Orthographic Blender views: horizontal yaw x vertical pitch. Decode on demand.
const pilot=document.querySelector('[data-pilot]');
if(pilot){
  const head=pilot.querySelector('img'),rest=head.src;
  const still=matchMedia('(max-width:740px), (pointer:coarse)');
  const frames=new Map();
  let active=false,raf=0,tx=-1,ty=0,x=-1,y=0,aimUntil=0,prev=0;
  function paint(time){
    raf=0;
    if(!active||still.matches||reduced.matches)return;
    const ease=1-Math.exp(-Math.min(50,time-prev)/78);prev=time;
    const look=time<aimUntil;
    x+=((look?-6:tx)-x)*ease;
    y+=((look?1:ty)-y)*ease;
    const path='images/flight/p'+Math.round(x)+'_'+Math.round(y)+'.webp';
    if(!frames.has(path)){
      const image=new Image();image.src=path;frames.set(path,image);
    }
    const frame=frames.get(path);
    if(frame.naturalWidth && head.src!==frame.src)head.src=frame.src;
    head.style.transform='translate3d('+x*1.35+'%,'+y*2+'%,0) rotate('+x*1.15+'deg)';
    if(!frame.complete||look||Math.abs(tx-x)+Math.abs(ty-y)>.025)wake();
  }
  function wake(){if(!raf&&active&&!still.matches&&!reduced.matches)raf=requestAnimationFrame(paint)}
  function reset(){
    aimUntil=0;tx=-1;ty=0;
    if(still.matches||reduced.matches){head.src=rest;head.style.transform=''}
    else wake();
  }
  new IntersectionObserver(([entry])=>{active=entry.isIntersecting;if(active)wake()}).observe(pilot);
  addEventListener('pointermove',e=>{
    if(!active||still.matches||reduced.matches)return;
    const r=pilot.getBoundingClientRect();
    tx=6*Math.tanh((e.clientX-r.left-r.width*.5)/(r.width*1.06));
    ty=2*Math.tanh((e.clientY-r.top-r.height*.4)/(r.height*.65));
    wake();
  },{passive:true});
  document.documentElement.addEventListener('pointerleave',reset);
  for(const m of [still,reduced])m.addEventListener('change',reset);
  document.addEventListener('look-at-screen',()=>{aimUntil=performance.now()+760;wake()});
}

// Tilt only the artwork, never the hit target.
document.addEventListener('pointermove',e=>{
  if(reduced.matches||e.pointerType!=='mouse')return;
  const c=e.target.closest('.work button,.work a.cover,.gallery button,.promo');
  if(!c)return;
  const r=c.getBoundingClientRect();
  c.style.setProperty('--rx',(0.5-(e.clientY-r.top)/r.height)*9+'deg');
  c.style.setProperty('--ry',((e.clientX-r.left)/r.width-.5)*12+'deg');
},{passive:true});
