const find=s=>document.querySelector(s);
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const cards=[...document.querySelectorAll('.sample')];
const keys=[...document.querySelectorAll('.keybed button')];
keys.forEach((key,i)=>{
  const platform=key.textContent;
  const matches=cards.filter(card=>!i||card.dataset.os.split(' ').includes(platform));
  key.querySelector('sup').textContent=matches.length;
  key.onclick=()=>{
    keys.forEach(k=>k.setAttribute('aria-pressed',String(k===key)));
    cards.forEach(card=>card.hidden=!matches.includes(card));
  };
});
find('.keybed').hidden=false;
addEventListener('hashchange',()=>{
  const card=document.getElementById(location.hash.slice(1));
  if(cards.includes(card)&&card.hidden){keys[0].click();card.scrollIntoView()}
});

const fan=find('.fan'),reel=find('#reel'),play=find('#play'),full=find('#full');
const clips=cards.map(card=>card.querySelector('[data-video]')).filter(Boolean);
// The five video chapters are each 4.5s. BLOOM opens a live demo instead.
const projects=[clips[2],find('#bloom button'),clips[1],clips[3],clips[0],clips[4]];
const duration=4500;
let current=0,visible=false,paused=reduced.matches;
let remaining=duration,started=0,timer=null,progress=null;
const tiles=projects.map((source,i)=>{
  const button=document.createElement('button');
  button.type='button';
  button.className='tile';
  const face=document.createElement('span');
  face.className='tile-face';
  const art=source.querySelector('img').cloneNode();
  art.loading='eager';
  art.draggable=false;
  const line=document.createElement('i');
  face.append(art,line);
  const title=document.createElement('small');
  title.textContent=source.dataset.title;
  button.append(face,title);
  button.onclick=()=>i===current?source.click():select(i);
  fan.append(button);
  return button;
});
function active(){return visible&&!paused&&!document.hidden&&!find('dialog').open}
function stop(){
  if(timer!==null){
    clearTimeout(timer);
    timer=null;
    remaining=Math.max(0,remaining-(performance.now()-started));
  }
  progress?.pause();
  reel.pause();
}
function sync(){
  play.setAttribute('aria-label',paused?'Запустить смену проектов':'Пауза');
  play.querySelector('path').setAttribute('d',paused?'M7 4v16l13-8Z':'M6 4h4v16H6zM14 4h4v16h-4z');
  if(!active()){stop();return}
  if(timer!==null)return;
  started=performance.now();
  timer=setTimeout(()=>select(current+1),remaining);
  progress.play();
  const chapter=clips.indexOf(projects[current]);
  if(chapter<0)return;
  const target=chapter*duration/1000+(duration-remaining)/1000;
  if(Math.abs(reel.currentTime-target)>.1)reel.currentTime=target;
  const index=current;
  reel.play().then(()=>{
    if(index===current&&active()&&!reel.seeking)reel.classList.add('showing');
  }).catch(()=>{if(index===current&&active())reel.classList.remove('showing')});
}
function select(n){
  stop();
  current=(n+tiles.length)%tiles.length;
  remaining=duration;
  reel.classList.remove('showing');
  const source=projects[current];
  tiles.forEach((tile,i)=>{
    const slot=(i-current+tiles.length+2)%tiles.length-2;
    tile.dataset.slot=slot;
    tile.tabIndex=slot===0?0:-1;
    tile.setAttribute('aria-label',(slot?'Выбрать: ':projects[i].dataset.demo?'Открыть демо: ':'Смотреть обзор: ')+projects[i].dataset.title);
  });
  const title=source.dataset.title;
  full.querySelector('strong').textContent=title;
  full.setAttribute('aria-label',tiles[current].getAttribute('aria-label'));
  find('.transport small').textContent='0'+(current+1)+' / 0'+tiles.length;
  const face=tiles[current].firstChild;
  face.append(reel);
  progress?.cancel();
  progress=face.querySelector('i').animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration,fill:'forwards'});
  progress.pause();
  if(visible&&!reduced.matches)document.dispatchEvent(new Event('look-at-screen'));
  if(fan.contains(document.activeElement)&&document.activeElement.matches(':focus-visible'))tiles[current].focus({preventScroll:true});
  sync();
}
reel.muted=true;
reel.onseeked=()=>{
  if(active()&&!reel.paused&&clips.includes(projects[current]))reel.classList.add('showing');
};
reel.onloadedmetadata=()=>{
  const chapter=clips.indexOf(projects[current]);
  if(chapter>=0&&active())reel.currentTime=chapter*duration/1000;
};
select(0);
find('#next').onclick=()=>select(current+1);
find('#prev').onclick=()=>select(current-1);
play.onclick=()=>{paused=!paused;sync()};
full.onclick=()=>projects[current].click();
const showcase=find('.showcase');
showcase.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();select(current+(e.key==='ArrowRight'?1:-1));
  }
});
let swipe=null;
fan.addEventListener('pointerdown',e=>{
  if(e.isPrimary&&e.pointerType!=='mouse')swipe=[e.clientX,e.clientY];
});
fan.addEventListener('pointercancel',()=>swipe=null);
fan.addEventListener('pointerup',e=>{
  if(!swipe||!e.isPrimary)return;
  const dx=e.clientX-swipe[0],dy=e.clientY-swipe[1];swipe=null;
  if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.3){
    select(current-Math.sign(dx));
    const suppress=e=>{if(e.detail){e.preventDefault();e.stopPropagation()}};
    fan.addEventListener('click',suppress,{once:true,capture:true});
    setTimeout(()=>fan.removeEventListener('click',suppress,true),300);
  }
});
fan.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||reduced.matches)return;
  const tile=e.target.closest('.tile');
  if(!tile)return;
  const box=tile.getBoundingClientRect();
  tile.style.setProperty('--ry',((e.clientX-box.left)/box.width-.5)*12+'deg');
  tile.style.setProperty('--rx',(.5-(e.clientY-box.top)/box.height)*10+'deg');
});
tiles.forEach(tile=>tile.onpointerleave=()=>{tile.style.removeProperty('--rx');tile.style.removeProperty('--ry')});
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(fan);
new MutationObserver(sync).observe(find('dialog'),{attributes:true,attributeFilter:['open']});
document.addEventListener('visibilitychange',sync);
reduced.addEventListener('change',()=>{paused=reduced.matches;sync()});

// Keep the actual service and price data in the portfolio, not in presentation code.
window.nikCatalog.then(({services})=>{
  const catalog=services.filter(item=>item.category==='dev');
  const costs={
    ai:'На цену влияют объём базы знаний и количество каналов связи.',
    api:'Оценю число сервисов и способы обмена данными между ними.',
    local:'Уточню задачу, объём данных и параметры компьютера или сервера.',
    bots:'Цена зависит от сценариев бота, способов оплаты и подключённых сервисов.',
    flow:'Важны количество источников, частота обновлений и формат отчёта.',
    web:'Стартовая цена указана за сайт. Стоимость приложения оценю отдельно.'
  };
  const brief=find('#items'),note=find('.scope'),quote=find('.quote-link');
  const selected=new Set();
  const toTelegram=find('footer [data-tg]').href;
  const task=find('#task'),status=find('#copy-status'),manual=find('#manual-copy');
  const hub=find('.hub'),wires=find('.wires');
  const plural=new Intl.PluralRules('ru');
  const paths=[];
  function rate(service){
    if(!service.price||service.price==='по задаче')return 'по задаче';
    return service.id==='web'?'Сайт '+service.price:service.price;
  }
  const serviceKeys=catalog.map(service=>{
    const wire=document.createElementNS('http://www.w3.org/2000/svg','path');
    wire.setAttribute('pathLength','100');
    paths.push(wire);
    wires.append(wire);
    const key=document.createElement('button');
    key.type='button';
    key.innerHTML=icon(service.id)+'<span></span><small></small>';
    key.querySelector('small').textContent=rate(service);
    key.querySelector('span').textContent=service.title;
    key.onclick=()=>{
      if(selected.has(service))selected.delete(service);
      else selected.add(service);
      renderBrief(service);
    };
    find('#directions').append(key);
    return key;
  });
  // Use actual button centres, including responsive row gaps.
  function trace(){
    const height=wires.clientHeight;
    if(!height)return;
    serviceKeys.forEach((key,i)=>{
      const start=i%2?200:0,sign=i%2?-1:1;
      const y=(key.offsetTop+key.offsetHeight/2)*300/height;
      const end=150+(y-150)*.48;
      paths[i].setAttribute('d','M'+start+' '+y+' C'+(start+34*sign)+' '+y+' '+(start+12*sign)+' '+end+' 100 '+end);
    });
  }
  new ResizeObserver(trace).observe(find('.circuit'));
  function message(){
    const text=['Привет, Ник! Хочу узнать цену и сроки проекта.'];
    if(task.value.trim())text.push(task.value.trim());
    if(selected.size)text.push('Нужны услуги:\n'+[...selected].map(s=>'• '+s.title+' — '+rate(s)).join('\n'));
    return text.join('\n\n');
  }
  function updateLink(){
    manual.hidden=true;status.textContent='';
    const link=new URL(toTelegram);
    link.searchParams.set('text',message());
    quote.href=link.href;
  }
  task.oninput=updateLink;
  find('#copy-brief').onclick=async()=>{
    const text=message();
    try{
      await navigator.clipboard.writeText(text);
      if(text===message())status.textContent='Текст заявки скопирован';
    }catch{
      if(text!==message())return;
      manual.value=text;manual.hidden=false;manual.focus();manual.select();
      status.textContent='Текст выделен. Выберите «Копировать».';
    }
  };
  function renderBrief(service){
    const lines=[...selected];
    serviceKeys.forEach((key,i)=>{
      const on=selected.has(catalog[i]);
      key.setAttribute('aria-pressed',String(on));
      paths[i].classList.toggle('on',on);
    });
    const active=lines.at(-1)||service;
    hub.querySelector('b').textContent=lines.length;
    hub.querySelector('span').textContent=({one:'услуга',few:'услуги'})[plural.select(lines.length)]||'услуг';
    note.hidden=!lines.length;
    note.querySelector('strong').textContent=active.title;
    note.querySelector('p').textContent=active.description;
    note.querySelector('span').textContent=active.tag;
    brief.replaceChildren(...lines.map((s,i)=>{
      const li=document.createElement('li');
      const text=document.createElement('span');text.textContent=s.title;
      const hint=document.createElement('small');hint.textContent=rate(s);text.append(hint);
      const remove=document.createElement('button');
      remove.textContent='×';remove.setAttribute('aria-label','Убрать: '+s.title);
      remove.onclick=()=>{
        serviceKeys[catalog.indexOf(s)].click();
        (brief.querySelectorAll('button')[Math.min(i,selected.size-1)]||task).focus({preventScroll:true});
      };
      li.append(text,remove);return li;
    }));
    if(!lines.length){
      const empty=document.createElement('li');empty.textContent='Выберите услуги на схеме или опишите задачу выше.';brief.append(empty);
    }
    find('#clear').disabled=!lines.length;
    find('#depends').textContent=lines.length>1?'Цены указаны за отдельные услуги. Оценю весь проект с учётом общих задач.':lines.length?costs[active.id]:'Для оценки нужны объём работ и желаемый срок.';
    const price=rate(active);
    find('.estimate b').textContent=lines.length===1&&price&&price!=='по задаче'?price:'После обсуждения';
    updateLink();
    if(!reduced.matches){
      brief.animate([{opacity:.55,transform:'translateY(-5px)'},{opacity:1,transform:'translateY(0)'}],{duration:225});
      hub.querySelector('b').animate([{transform:'scale(.72)'},{transform:'scale(1)'}],{duration:230});
    }
  }
  find('#clear').onclick=()=>{selected.clear();renderBrief(catalog[0])};
  if(catalog.length){
    selected.add(catalog[0]);
    renderBrief(catalog[0]);
    find('#service-list').hidden=true;
    find('#pricing').hidden=false;
  }
}).catch(()=>{
  find('#service-list').hidden=false;
  find('#pricing').hidden=true;
});
