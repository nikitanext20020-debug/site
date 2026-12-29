// Carry a covered frame between documents. The incoming cover exists before paint.
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clouds=document.querySelector('.flight');
const label=clouds.querySelector('span');
const key='nik-flight';
let leaving=false;
const sprite=i=>{
  const img=new Image();
  img.className='pix';img.alt='';
  img.src=new URL('../images/flight/wisp'+(i%6+1)+'.png',import.meta.url);
  return img;
};
function clearFlight(){
  leaving=false;
  document.documentElement.classList.remove('arriving');
  clouds.className='flight';
}
if(document.documentElement.classList.contains('arriving')){
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(!document.documentElement.classList.contains('arriving'))return;
    clouds.classList.add('landing');
    setTimeout(()=>{if(clouds.classList.contains('landing'))clearFlight()},950);
    document.documentElement.classList.remove('arriving');
  }));
}
clouds.addEventListener('animationend',e=>{
  if(e.target===clouds&&e.animationName==='land')clearFlight();
});
addEventListener('pageshow',e=>{if(e.persisted)clearFlight()});
document.addEventListener('click',async e=>{
  const a=e.target.closest('a[href]');
  if(!a||reduced.matches||a.target||a.hasAttribute('download')||e.defaultPrevented||e.button||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
  const u=new URL(a.href);
  if(u.origin!==location.origin||u.pathname===location.pathname||a.getAttribute('href').startsWith('#'))return;
  const link=[...document.querySelectorAll('#nav a')].find(l=>new URL(l.href).pathname===u.pathname);
  const story=a.matches('a.spread,a.note-link');
  if(!link&&!story)return;
  e.preventDefault();
  if(leaving)return;
  leaving=true;
  label.textContent=link?.textContent||'Статьи';
  clouds.className='flight departing';
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  // Some WebKit versions omit child transitions from getAnimations({subtree:true}).
  const edge=clouds.querySelector('i:last-of-type');
  const sail=edge.getAnimations?.().find(animation=>animation.animationName==='sail');
  await (sail?.finished?Promise.race([sail.finished.catch(()=>{}),delay(590)]):delay(500));
  try{sessionStorage.setItem(key,JSON.stringify({time:Date.now(),path:u.pathname}))}catch{}
  location.assign(u.href);
  setTimeout(clearFlight,2200);
});


const bank=document.querySelector('.bank');
if(bank){
  // The distant wisps drift slowly; the foreground splits around the lens.
  for(const [name,frames] of [['horizon',[2,4,0]],['middle',[3,1]],['near',[5,2]]]){
    const layer=document.createElement('div');
    layer.className=name;
    for(const frame of frames)layer.append(sprite(frame));
    bank.append(layer);
  }
  let pending=false;
  function paint(){
    pending=false;
    const rect=bank.getBoundingClientRect();
    const depth=Math.max(0,Math.min(1,(innerHeight-rect.top)/(innerHeight+rect.height)));
    const t=Math.max(0,Math.min(1,(depth-.08)/.82));
    bank.style.setProperty('--pass',reduced.matches?0:t*t*(3-2*t));
  }
  function queue(){
    if(!pending){pending=true;requestAnimationFrame(paint)}
  }
  function follow(){
    removeEventListener('scroll',queue);
    if(!reduced.matches)addEventListener('scroll',queue,{passive:true});
    paint();
  }
  follow();
  reduced.addEventListener('change',follow);
  addEventListener('resize',queue);
  addEventListener('pageshow',queue);
  document.fonts.ready.then(queue);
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
  // Touch devices use the single poster, not the desktop sequence of Blender views.
  let nod;
  document.addEventListener('look-at-screen',()=>{
    if(!active||reduced.matches)return;
    if(still.matches){
      nod?.cancel();
      nod=head.animate([
        {transform:'none'},
        {transform:'translate(-6%,4%) rotate(-9deg)',offset:.32},
        {transform:'translate(-5%,3%) rotate(-7deg)',offset:.6},
        {transform:'none'}
      ],{duration:880,easing:'ease-in-out'});
    }else{aimUntil=performance.now()+760;wake()}
  });
  reduced.addEventListener('change',()=>nod?.cancel());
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
