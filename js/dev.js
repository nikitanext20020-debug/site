const find=s=>document.querySelector(s);
const reel=find('#reel'), tube=find('.tube'), cabinet=find('.cabinet');
const buttons=[...document.querySelectorAll('.channels button')];
const projects=[...document.querySelectorAll('.promo')];
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const screen=find('#watch'), mode=find('#mode'), pause=find('#toggle-air');
let current=-1, visible=false, stopped=reduced.matches, scrubbing=false, timer, tick;
let blocked=false,starting=false;
const segment=4.5;
const reelLength=projects.length*segment;
reel.muted=true;

// The glass and the cabinet are projected once from their original resolution.
function projection([[x0,y0],[x1,y1],[x2,y2],[x3,y3]]){
  const a=x1-x2,b=x3-x2,c=y1-y2,d=y3-y2;
  const x=x0-x1+x2-x3,y=y0-y1+y2-y3;
  const g=(x*d-b*y)/(a*d-b*c), k=(a*y-x*c)/(a*d-b*c);
  return new DOMMatrix([(x1-x0+x1*g)/800,(y1-y0+y1*g)/800,0,g/800,
    (x3-x0+x3*k)/564,(y3-y0+y3*k)/564,0,k/564,0,0,1,0,x0,y0,0,1]);
}
const stage=find('.on-air'), story=find('.broadcast'), receiver=find('.receiver');
const face=find('.face'),side=find('.flank'),lid=find('.lid'),handle=find('.handle'),hand=find('.operator-hand');
const compact=matchMedia('(max-width:740px)');
const touchGlass=matchMedia('(max-width:740px), (pointer:coarse)');
const limit=x=>Math.min(1,Math.max(0,x));
const smooth=x=>x*x*(3-2*x);
let geometry, lastY=scrollY, position=-1;
function measure(){
  const w=receiver.clientWidth,h=receiver.clientHeight;
  const width=stage.clientWidth,height=stage.clientHeight;
  const desktop=!compact.matches;
  const size=desktop?Math.min(innerWidth*.77,height*.776,1110):Math.min(innerWidth*.821,height*.54);
  const cx=width/2-receiver.offsetLeft;
  const cy=desktop?height*.467-receiver.offsetTop:receiver.offsetHeight+17-size*.532;
  // On touch devices an affine screen avoids WebKit flattening the video.
  const source=(touchGlass.matches
    ? [[.072,.188],[.731,.298],[.717,.899],[.058,.789]]
    : [[.066,.167],[.726,.303],[.706,.891],[.085,.71]])
    .map(([x,y])=>[x*w,y*h]);
  const dest=[[-.5,-.3525],[.5,-.3525],[.5,.3525],[-.5,.3525]].map(([x,y])=>[cx+x*size,cy+y*size]);
  geometry={source,dest,w,h,length:story.offsetHeight-height};
  position=-1;
  update(false);
}
function focus(progress){
  const t=reduced.matches?0:smooth(limit(progress/.79));
  if(t===position)return;
  position=t;
  const {source,dest,w,h}=geometry;
  const quad=source.map((corner,i)=>corner.map((x,j)=>x+(dest[i][j]-x)*t));
  const glass=projection(quad);
  tube.style.transform=glass.scale(.5).toString();
  const front=glass.translate(-74,-64);
  face.style.transform=front.toString();
  function point(x,y){
    const p=front.transformPoint({x,y});
    return [p.x/p.w,p.y/p.w];
  }
  const left=point(17,12),right=point(930,12),bottom=point(930,724);
  const depth=w*(1-t)*.215,up=h*(.042+.084*(1-t));
  const rearL=[left[0]+depth,left[1]-up*(touchGlass.matches?1:.79)],rearR=[right[0]+depth,right[1]-up];
  lid.style.transform=projection([rearL,rearR,right,left]).toString();
  side.hidden=t>.98;
  if(!side.hidden)side.style.transform=projection([right,rearR,[bottom[0]+depth,bottom[1]-up-(touchGlass.matches?0:h*.064*(1-t))],bottom]).toString();
  handle.style.transform=new DOMMatrix().translate(depth*.6,-up*.46).multiply(front).translate(272,-74).toString();
  stage.style.setProperty('--focus',t);
  stage.style.setProperty('--fade',1-smooth(limit(t*2.85)));
  stage.style.setProperty('--show',smooth(limit((t-.35)/.48)));
  const cinema=t>.38&&!compact.matches;
  if(t>0&&cabinet.style.length)cabinet.style.cssText='';
  if(stage.classList.contains('cinema')!==cinema){
    stage.classList.toggle('cinema',cinema);
    find('.program').inert=cinema;
  }
}

// Keep the finger on the physical key, even while the cabinet is turning.
let gesture, lastChannel=0;
function pressKey(backwards){
  if(reduced.matches || !visible || document.hidden)return;
  gesture?.cancel();
  const x=backwards?-126:0;
  gesture=hand.animate([
    {opacity:0,transform:'translate(215px,265px) rotate(12deg)'},
    {opacity:1,transform:'translate('+(x+42)+'px,24px) rotate(-17deg)',offset:.28},
    {opacity:1,transform:'translate('+x+'px,0) rotate(-17deg) scale(.98)',offset:.44},
    {opacity:1,transform:'translate('+x+'px,0) rotate(-17deg) scale(.98)',offset:.57},
    {opacity:1,transform:'translate('+(x+36)+'px,20px) rotate(-14deg)',offset:.72},
    {opacity:0,transform:'translate(212px,285px) rotate(10deg)'}
  ],{duration:970,easing:'ease-in-out'});
}

function status(){
  const time=reel.currentTime;
  const n=Math.min(projects.length-1,Math.floor(time/segment));
  if(n!==current){
    if(current!==-1&&!reduced.matches){
      tube.classList.remove('zap');void tube.offsetWidth;tube.classList.add('zap');
    }
    if(current!==-1)document.dispatchEvent(new Event('look-at-screen'));
    current=n;
    if(!scrubbing)lastChannel=n;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
    const {title,video}=projects[n].dataset;
    find('#channel-no').textContent='CH 0'+(n+1);
    find('#channel-name').textContent=title;
    screen.dataset.title=title;screen.dataset.video=video;
    screen.setAttribute('aria-label','Смотреть '+title+' целиком');
  }
  tube.style.setProperty('--time',time/reelLength);
  find('#counter').textContent='00:'+String(Math.floor(time)).padStart(2,'0');
}
function playback(){
  const paused=stopped||blocked;
  const playing=visible&&!document.hidden&&!paused&&!scrubbing&&!find('dialog').open;
  if(playing&&reel.paused&&!starting){
    starting=true;
    reel.play().catch(e=>{
      if(e.name==='NotAllowedError'){blocked=true;playback()}
    }).finally(()=>{starting=false});
  }else if(!playing&&!reel.paused)reel.pause();
  mode.textContent=scrubbing?'▶▶':paused?'Ⅱ':'▶';
  find('#air-pause').textContent=paused?'▶':'Ⅱ';
  find('#air-pause').setAttribute('aria-label',paused?'Продолжить':'Пауза');
  const label=paused?'Воспроизвести':'Пауза';
  pause.textContent=paused?'▶　Смотреть':'Ⅱ　Пауза';
  for(const key of [pause,find('#power'),find('#stop')])key.setAttribute('aria-label',label);
}
function channel(n){
  clearTimeout(timer);scrubbing=false;
  blocked=false;
  const next=(n+projects.length)%projects.length;
  if(next!==current)pressKey(n<current);
  wanted=next*segment;
  seekLatest();playback();
}
buttons.forEach((b,i)=>b.onclick=()=>channel(i));
find('#power').onclick=find('#stop').onclick=pause.onclick=()=>{
  stopped=!(stopped||blocked);blocked=false;
  clearTimeout(timer);scrubbing=false;
  playback();
};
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
reduced.onchange=()=>{stopped=reduced.matches;measure();playback()};
addEventListener('pageshow',()=>{measure();playback()});
let wanted=null;
function seekLatest(){
  if(wanted===null||reel.seeking||!reel.readyState)return;
  const seconds=wanted;wanted=null;
  if(Math.abs(reel.currentTime-seconds)>.025)reel.currentTime=seconds;
  status();
}
reel.addEventListener('seeked',seekLatest);
reel.addEventListener('loadeddata',seekLatest);
function update(user=true){
  tick=0;
  const distance=-story.getBoundingClientRect().top;
  const hold=geometry.length, reverse=scrollY<lastY;
  const moved=scrollY!==lastY;
  lastY=scrollY;
  if(reduced.matches||hold<1){focus(0);return}
  const rate=limit(distance/hold);
  focus(rate);
  if(!user||!moved||stopped||!visible||distance<0||distance>hold+32)return;
  if(!scrubbing){scrubbing=true;playback()}
  mode.textContent=reverse?'◀◀':'▶▶';
  wanted=rate*(reelLength-.1);
  const slot=Math.floor(wanted/segment);
  if(slot!==lastChannel){pressKey(reverse);lastChannel=slot}
  seekLatest();clearTimeout(timer);
  timer=setTimeout(()=>{scrubbing=false;playback()},240);
}
function schedule(){if(!tick)tick=requestAnimationFrame(()=>update())}
addEventListener('scroll',schedule,{passive:true});
const resize=new ResizeObserver(measure);
for(const node of [stage,story,receiver])resize.observe(node);
touchGlass.addEventListener('change',measure);
addEventListener('orientationchange',()=>requestAnimationFrame(measure));
measure();
cabinet.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||reduced.matches||position>.05)return;
  const r=receiver.getBoundingClientRect();
  cabinet.style.setProperty('--yaw',((e.clientX-r.left)/r.width-.5)*6+'deg');
  cabinet.style.setProperty('--pitch',(.5-(e.clientY-r.top)/r.height)*4+'deg');
});
cabinet.onpointerleave=()=>{cabinet.style.cssText=''};
find('#air-prev').onclick=()=>channel(current-1);
find('#air-next').onclick=()=>channel(current+1);
find('#air-pause').onclick=()=>pause.click();
const bounds=cabinet.getBoundingClientRect();
visible=bounds.bottom>0&&bounds.top<innerHeight;
status();playback();

// Keep the actual service and price data in the portfolio, not in presentation code.
window.nikCatalog.then(({services})=>{
  const catalog=services.filter(item=>item.category==='dev');
  const costs={
    ai:'На цену влияют объём базы знаний и количество каналов связи.',
    api:'Оценю число сервисов и способы обмена данными между ними.',
    local:'Уточню задачу, объём данных и параметры компьютера или сервера.',
    bots:'Цена зависит от сценариев бота, способов оплаты и подключённых сервисов.',
    flow:'Важны количество источников, частота обновлений и формат отчёта.',
    web:'Уточню число страниц, роли пользователей и функции личного кабинета.'
  };
  const brief=find('#items'),note=find('.scope'),quote=find('.quote-link');
  const selected=new Set();
  const toTelegram=find('footer [data-tg]').href;
  const pad=n=>String(n).padStart(2,'0');
  const serviceKeys=catalog.map(service=>{
    const key=document.createElement('button');
    key.type='button';
    key.innerHTML=icon(service.id)+'<span></span><i></i>';
    key.querySelector('span').textContent=service.title;
    key.onclick=()=>{
      if(selected.has(service))selected.delete(service);
      else selected.add(service);
      renderBrief(service);
    };
    find('#directions').append(key);return key;
  });
  function renderBrief(service){
    const lines=[...selected];
    serviceKeys.forEach((key,i)=>key.setAttribute('aria-pressed',String(selected.has(catalog[i]))));
    const active=lines.at(-1)||service;
    note.querySelector('strong').textContent=active.title;
    note.querySelector('p').textContent=active.description;
    note.querySelector('span').textContent=active.tag;
    brief.replaceChildren(...lines.map((s,i)=>{
      const li=document.createElement('li');
      const text=document.createElement('span');text.textContent=pad(i+1)+' / '+s.title;
      const remove=document.createElement('button');remove.textContent='×';remove.setAttribute('aria-label','Убрать: '+s.title);
      remove.onclick=()=>serviceKeys[catalog.indexOf(s)].click();
      li.append(text,remove);return li;
    }));
    if(!lines.length){
      const empty=document.createElement('li');empty.textContent='Выберите услуги или опишите задачу в Telegram.';brief.append(empty);
    }
    const label=lines.map(s=>s.title).join(', ');
    find('.receipt-head span').textContent='× '+pad(lines.length);
    find('#clear').disabled=!lines.length;
    find('#depends').textContent=lines.length>1?'Уточню, как связать выбранные задачи и какие материалы уже есть.':lines.length?costs[active.id]:'Для оценки нужны объём работ и желаемый срок.';
    const price=active.price;
    find('.estimate span').textContent=lines.length===1&&price&&price!=='по задаче'?price:'После обсуждения';
    quote.href=toTelegram+'?text='+encodeURIComponent('Привет, Ник! Хочу узнать цену и сроки проекта.'+(label?' Нужно: '+label+'.':''));
    if(!compact.matches&&!reduced.matches)brief.animate([{opacity:.55,transform:'translateY(-5px)'},{opacity:1,transform:'translateY(0)'}],{duration:225});
  }
  find('#clear').onclick=()=>{selected.clear();renderBrief(catalog[0])};
  if(catalog.length){selected.add(catalog[0]);renderBrief(catalog[0])}
}).catch(()=>{find('#services').hidden=true});
