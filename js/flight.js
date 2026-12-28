// Clouds.tsx from the supplied prototype, using six pre-rendered pixel sprites.
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clouds=document.createElement('div');
clouds.className='flight';
clouds.setAttribute('aria-hidden','true');
const title=document.createElement('span');
const sprite=i=>{
  const img=new Image();
  img.className='pix';img.alt='';
  img.src='images/flight/wisp'+(i%6+1)+'.png';
  return img;
};
if(!reduced.matches){
  const narrow=innerWidth<740,cols=narrow?4:6;
  for(let i=0;i<cols*7;i++){
    const col=i%cols,row=Math.floor(i/cols),left=col<cols/2;
    const c=sprite(i);
    c.style.cssText='left:'+(col*(narrow?30:19)-12+row%2*6)+'vw;top:'+(row*16.5-12+i*5%6)+'vh;'+
    '--offset:'+(left?-125:125)+'vw;--delay:'+(i*37%11*12)+'ms;width:max('+(36+i*13%4*4)+'vw,40vh);scale:'+(left?1:-1)+' 1';
    clouds.append(c);
  }
  clouds.append(title);document.body.append(clouds);
}
const key='nik-flight';
try{
  const landed=Number(sessionStorage.getItem(key));
  sessionStorage.removeItem(key);
  if(!reduced.matches && Date.now()-landed<5000){
    title.textContent=document.querySelector('#nav [aria-current]').textContent;
    clouds.classList.add('landing');
  }
}catch{}
let leaving=false;
addEventListener('pageshow',e=>{if(e.persisted)clouds.className='flight'});
addEventListener('pagehide',()=>{leaving=false;clouds.className='flight'});
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]');
  if(!a||reduced.matches||a.target||a.hasAttribute('download')||e.defaultPrevented||e.button||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
  const u=new URL(a.href);
  if(u.origin!==location.origin||u.pathname===location.pathname||a.getAttribute('href').startsWith('#'))return;
  const link=[...document.querySelectorAll('#nav a')].find(l=>new URL(l.href).pathname===u.pathname);
  if(!link)return;
  e.preventDefault();
  if(leaving)return;
  leaving=true;
  title.textContent=link.textContent;
  clouds.className='flight departing';
  setTimeout(()=>{
    try{sessionStorage.setItem(key,Date.now())}catch{}
    location.assign(u.href);
    setTimeout(()=>{leaving=false;clouds.className='flight'},1600);
  },590);
});
const bank=document.querySelector('.bank');
if(bank){
  for(let i=0;i<12;i++){
    const img=sprite(i+2);
    img.style.cssText='left:'+(i*9.5-10)+'%;top:'+(i%3*19)+'px;--dir:'+(i<6?-1:1)+';--k:'+(1+i%3*.5)+';opacity:'+(0.53+i%3*.22);
    bank.append(img);
  }
  const shift=()=>bank.style.setProperty('--shift',Math.min(1,Math.max(0,(innerHeight-bank.getBoundingClientRect().top)/(innerHeight*.87)))+'');
  if(!reduced.matches){addEventListener('scroll',shift,{passive:true});addEventListener('resize',shift);shift()}
}
const sky=document.querySelector('.sky');
if(sky)for(let i=0;i<3;i++){
  const c=sprite(3+i);c.classList.add('drift','drift'+i);sky.append(c);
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
