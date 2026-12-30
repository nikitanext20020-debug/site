const find=s=>document.querySelector(s);
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const compact=matchMedia('(max-width:740px)');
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

const reel=find('#reel'),play=find('#play'),watch=find('#watch');
const clips=cards.map(card=>card.querySelector('[data-video]')).filter(Boolean);
// The two reel encodes have identical 4.5-second chapters.
const segment=4.5;
let current=-1,visible=false,paused=reduced.matches;
const bars=clips.map(()=>find('.meter').appendChild(document.createElement('i')));
function select(index){
  if(current===index)return;
  current=index;
  const title=clips[index].dataset.title;
  find('#full strong').textContent=title;
  find('#full small').textContent=String(index+1).padStart(2,'0');
  watch.setAttribute('aria-label','Смотреть обзор: '+title);
  bars.forEach((bar,i)=>bar.classList.toggle('lit',i===index));
}
select(0);
reel.muted=true;
reel.ontimeupdate=()=>select(Math.min(clips.length-1,Math.floor(reel.currentTime/segment)));
function sync(){
  play.textContent=paused?'▶':'Ⅱ';
  play.setAttribute('aria-label',paused?'Воспроизвести':'Пауза');
  if(paused||!visible||document.hidden||find('dialog').open)reel.pause();
  else reel.play().catch(e=>{
    if(e.name!=='AbortError'){paused=true;sync()}
  });
}
function step(by){
  const n=(current+by+clips.length)%clips.length;
  select(n);
  reel.currentTime=n*segment+.08;
}
find('#next').onclick=()=>step(1);
find('#prev').onclick=()=>step(-1);
play.onclick=()=>{paused=!paused;sync()};
watch.onclick=find('#full').onclick=()=>clips[current].click();
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(reel);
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
