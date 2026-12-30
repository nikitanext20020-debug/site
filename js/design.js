const title=document.querySelector('h1');
title.setAttribute('aria-label',title.textContent);
title.replaceChildren(...Array.from(title.textContent,letter=>{
  const span=document.createElement('span');span.textContent=letter;span.setAttribute('aria-hidden','true');return span;
}));
const rail=document.querySelector('.prints');
const count=document.querySelector('.advance span');
const buttons=document.querySelectorAll('.advance button');
const cards=[];
let index=0,drag=null,swiped=false;
function shift(n){
  index=(n+cards.length)%cards.length;
  count.textContent='0'+(index+1)+' / 0'+cards.length;
  cards.forEach((card,i)=>{
    const offset=(i-index+cards.length+3)%cards.length-3;
    card.style.setProperty('--offset',offset);
    card.style.setProperty('--abs',Math.abs(offset));
    card.classList.toggle('outside',Math.abs(offset)>2);
    card.tabIndex=offset===0?0:-1;
  });
}
buttons[0].onclick=()=>shift(index-1);
buttons[1].onclick=()=>shift(index+1);
const works=['yt-preview-3','social-2','yt-preview-1','yt-preview-4','social-1','yt-preview-2'];
for(const [i,name] of works.entries()){
  const b=document.createElement('button');
  b.innerHTML='<img alt="Открыть обложку '+(i+1)+'" width="640" height="360" draggable="false" src="images/design/thumb/'+name+'.webp">';
  b.onclick=e=>{
    if(swiped&&e.detail)return;
    if(index!==i){shift(i);return}
    const source=all.find(x=>x.dataset.photo.endsWith('/'+name+'.webp'));
    if(!source)return;
    show(source.dataset.title,new Image());
    photoControls(source,all.filter(n=>n.dataset.kind==='previews'));
  };
  cards.push(b);rail.append(b);
}
shift(0);
rail.onpointerdown=e=>{
  if(e.button!==0)return;
  drag=e.clientX;swiped=false;
};
rail.onpointermove=e=>{
  if(drag===null)return;
  const dx=e.clientX-drag;
  if(!swiped&&Math.abs(dx)<6)return;
  swiped=true;rail.setPointerCapture(e.pointerId);
  rail.classList.add('moving');
  rail.style.setProperty('--drag',dx*.72+'px');
  rail.style.setProperty('--lean',dx*.033+'deg');
};
rail.onpointerup=e=>{
  if(drag!==null&&Math.abs(e.clientX-drag)>34)shift(index+Math.sign(drag-e.clientX));
  rail.onpointercancel();
};
rail.onpointercancel=()=>{drag=null;rail.classList.remove('moving');rail.style.cssText=''};
rail.onpointerleave=()=>{if(!swiped)drag=null};
// Use the original artwork for both the wall and the lightbox.
const wall=document.querySelector('.wall');
const filters=[...document.querySelectorAll('[data-filter]')];
const originalAlt=new Map([...wall.querySelectorAll('a')].map(a=>[a.href,a.querySelector('img').alt]));
const order=['yt-gta6','track-snow','poster-meadow','yt-wb','track-field','yt-preview-3','work-1','logo-4','yt-preview-2','yt-preview-4','social-2','card-2','banner-2','work-3','yt-preview-1','logo-2','social-1','banner-4','card-3','logo-5','card-1','banner-1','work-2','logo-1','card-4','banner-3','logo-3'];
const categories={track:'artwork',poster:'artwork',previews:'previews',cards:'marketplaces',logos:'logos',banners:'banners'};
const short={track:'Обложка трека',poster:'Постер',previews:'Превью YouTube',cards:'Карточка товара',logos:'Логотип',banners:'Шапка канала'};
const motion=matchMedia('(prefers-reduced-motion:reduce)');
const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
    entry.target.classList.add('present');observer.unobserve(entry.target);
  }
},{rootMargin:'70px 0px'});
const all=[];
let filter='all';
function drawWall(next){
  filter=next;
  filters.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
  const cards=all.filter(n=>filter==='all'||n.dataset.kind===filter);
  const columns=innerWidth<620?1:innerWidth<960?2:3;
  const slots=Array.from({length:columns},()=>document.createElement('div'));
  const heights=slots.map(()=>0);
  observer.disconnect();
  wall.classList.toggle('mixed',next==='all');
  cards.forEach((card,i)=>{
    const col=heights.indexOf(Math.min(...heights));
    heights[col]+=Number(card.dataset.h)+.22;
    slots[col].append(card);
    card.style.setProperty('--delay',col*55+'ms');
    card.classList.remove('present');observer.observe(card);
  });
  wall.replaceChildren(...slots);
}
function choose(next){
  drawWall(next);
  document.getElementById('galleries').scrollIntoView({block:'start'});
}
filters.forEach(b=>b.onclick=()=>{
  const value=b.dataset.filter;
  history.replaceState(null,'',value==='all'?'#galleries':'#'+value);
  choose(value);
});
const categoryHash=()=>filters.find(b=>b.dataset.filter===location.hash.slice(1));
addEventListener('hashchange',()=>{if(categoryHash())choose(categoryHash().dataset.filter)});
for(const query of ['(max-width:619px)','(max-width:959px)'])matchMedia(query).onchange=()=>drawWall(filter);
const key=w=>w.image.split('/').pop().split('.')[0];
window.nikCatalog.then(data=>{
 const list=data.design_gallery.filter(w=>categories[w.category]&&url(w.image)).sort((a,b)=>(order.indexOf(key(a))+1||99)-(order.indexOf(key(b))+1||99));
 const positions={};
 for(const item of list){
   const id=key(item),kind=categories[item.category];
   const service=data.services.find(s=>s.category==='design'&&s.link==='#'+kind);
   const category=short[item.category];
   const name=item.caption?.trim()||category;
   const position=positions[kind]=(positions[kind]||0)+1;
   const card=document.createElement('button');
   card.type='button';card.dataset.photo=url(item.image);card.dataset.title=name;card.dataset.kind=kind;
   const label=name===category?category:category+' — '+name;
   card.setAttribute('aria-label',[label+', № '+position,service?.price].filter(Boolean).join(', '));
   const tall=['work-1','work-2','work-3','card-3','card-4'].includes(id);
   const imageRatio={'track-snow':0.8673986,'poster-meadow':1.7309783,'track-field':1,'logo-1':427/782,'logo-2':427/782,'logo-3':567/749,'logo-4':502/634,'logo-5':713/1099};
   const ratio=tall ? 1.32 : imageRatio[id] || (kind==='marketplaces' ? .67 : .5625);
   card.dataset.h=ratio;card.style.setProperty('--ratio',1/ratio);
   const img=new Image();img.loading='lazy';img.src=url(item.thumb)||url(item.image);img.alt=originalAlt.get(card.dataset.photo)||label;
   const surface=document.createElement('div');surface.className='foil';
   const corner=document.createElement('i');corner.textContent='↗';corner.setAttribute('aria-hidden','true');
   surface.append(img,corner);
   const caption=document.createElement('div');caption.className='legend';
   for(const [tag,value] of [['b',name],['span',service?.price],['small',name!==category&&category]]){
     if(!value)continue;
     const t=document.createElement(tag);t.textContent=value;caption.append(t);
   }
   card.append(surface,caption);
   card.onpointermove=e=>{
     if(e.pointerType!=='mouse'||motion.matches)return;
     const r=surface.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=Math.min(1,(e.clientY-r.top)/r.height);
     surface.style.setProperty('--cx',x*100+'%');surface.style.setProperty('--cy',y*100+'%');
     surface.style.setProperty('--tiltx',(.5-y)*12+'deg');surface.style.setProperty('--tilty',(x-.5)*16+'deg');
   };
   all.push(card);
 }
 if(!all.length)return;
 document.querySelector('.switches').hidden=false;
 if(categoryHash())choose(categoryHash().dataset.filter);else drawWall('all');
 if(location.hash==='#maker')document.querySelector('#maker').scrollIntoView({behavior:'instant'});
});
const backgrounds=[['t-dream','Космос'],['t-anim','Дракон'],['t-self','Отражение'],['t-hype','Взлёт'],['lake','Озеро']];
const tones=[['#ffbf49','Золотой'],['#fff5ed','Белый'],['#ff8065','Коралловый'],['#83ffcd','Мятный'],['#c2aaff','Сиреневый']];
const headline=document.querySelector('#headline'),mockup=document.querySelector('.mockup');
let theme=0,tone=0;
function compose(){
  const text=headline.value.trim().slice(0,28);
  const label=mockup.querySelector('strong');
  label.textContent=text||'Заголовок обложки';
  label.style.color=tones[tone][0];
  const longest=Math.max(...label.textContent.split(/\s/).map(s=>s.length));
  label.style.fontSize=Math.min(9,81/Math.max(1,longest))+'cqw';
  mockup.querySelector('img').src='images/flight/'+backgrounds[theme][0]+'.webp';
  document.querySelector('#maker .btn').href=document.querySelector('[data-tg]').href+'?text='+encodeURIComponent('Привет! Хочу обложку «'+label.textContent.replace(/\s+/g,' ')+'». Фон: '+backgrounds[theme][1]+', цвет: '+tones[tone][1]+'.');
}
headline.oninput=()=>{
 if(headline.value.split('\n').length>2)headline.value=headline.value.replace(/\n(?=[^\n]*\n)/g,' ');
 compose();
};
for(const [group,items] of [['stock',backgrounds],['tones',tones]]){
  const row=document.querySelector('.'+group);
  items.forEach(([value,name],i)=>{
    const b=document.createElement('button');
    b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(!i));
    if(group==='stock')b.style.backgroundImage='url(images/flight/'+value+'.webp)';
    else b.style.backgroundColor=value;
    b.onclick=()=>{
      row.querySelector('[aria-pressed=true]').setAttribute('aria-pressed','false');
      b.setAttribute('aria-pressed','true');
      if(group==='stock')theme=i;else tone=i;
      compose();
    };
    row.append(b);
  });
}
compose();


let photos=[],current;
const dialog=document.querySelector('dialog');
document.addEventListener('click',e=>{
  const active=e.target.closest('[data-photo]');
  if(active)photoControls(active,all.filter(n=>n.isConnected));
});
function photoControls(active,group){
  photos=group;
  current=photos.indexOf(active);
  const controls=document.createElement('div');
  controls.className='photo-nav';
  controls.innerHTML='<button aria-label="Назад">←</button><span></span><button aria-label="Вперёд">→</button>';
  document.querySelector('#content').append(controls);
  controls.firstElementChild.onclick=()=>browse(-1);
  controls.lastElementChild.onclick=()=>browse(1);
  browse(0);
}
function browse(delta){
  current=(current+delta+photos.length)%photos.length;
  const {photo,title}=photos[current].dataset;
  const image=document.querySelector('#content img');
  image.src=photo;image.alt=title;document.querySelector('#modal-heading').textContent=title;
  document.querySelector('.photo-nav span').textContent=(current+1)+' / '+photos.length;
}
document.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  const delta=e.key==='ArrowRight'?1:-1;
  if(dialog.open&&dialog.querySelector('.photo-nav'))browse(delta);
  else if(e.target.closest('.carousel')){shift(index+delta);cards[index].focus({preventScroll:true})}
});
