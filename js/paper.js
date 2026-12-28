// Public reader and CMS preview share the same rendering and URL rules.
export const topics=['Разработка','Нейросети','Дизайн','Монтаж','За кадром'];
export const covers={
  channels:['Два канала','images/console/ridge.webp'],
  thumbnail:['Превью','images/design/thumb/yt-preview-2.webp'],
  desk:['Монтажная','videos/Nikita.webp'],
  pilot:['Оператор','images/console/air-sm.webp'],
  lake:['Озеро','images/flight/lake.webp'],
  shot:['Скриншот','videos/projects/kadr-art.webp'],
  sky:['Город','images/flight/sunset.webp'],
  film:['Цвет','videos/Color.webp']
};
const root=new URL('../',import.meta.url);
export function node(tag,cls='',text=''){
  const n=document.createElement(tag);
  if(cls)n.className=cls;
  if(text)n.textContent=text;
  return n;
}
export function secureURL(raw){
  try{
    const url=new URL(raw);
    if(url.protocol==='https:'&&!url.username&&!url.password)return url.href;
  }catch{}
  return '';
}
export function getCatalog(data){
  if(!Array.isArray(data))throw Error('Не удалось прочитать список статей.');
  const ids=new Set();
  for(const a of data){
    if(!a||!['slug','title','category','cover','date','summary','body'].every(k=>typeof a[k]==='string'&&a[k].trim())
      ||!/^[a-z0-9][a-z0-9-]*$/.test(a.slug)||ids.has(a.slug)
      ||!/^\d{4}-\d\d-\d\d$/.test(a.date)||!Number.isFinite(Date.parse(a.date))
      ||!(Object.hasOwn(covers,a.cover)||secureURL(a.cover)))throw Error('Проверьте поля и уникальность адресов статей.');
    ids.add(a.slug);
  }
  return data.slice().sort((a,b)=>b.date.localeCompare(a.date));
}
export const minutes=text=>Math.max(1,Math.ceil(text.trim().split(/\s+/).length/190))+' мин';
const dateFmt=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
export function meta(a){
  const n=node('div','byline');
  const d=node('time','',dateFmt.format(new Date(a.date)));d.dateTime=a.date;
  n.append(node('b','',a.category),d,node('span','',minutes(a.body)));
  return n;
}
export function cover(a,lazy=false){
  const key=Object.hasOwn(covers,a.cover)?a.cover:'custom';
  const art=node('div','print-art art-'+key);
  const pic=node('img');
  pic.alt='';pic.referrerPolicy='no-referrer';pic.decoding='async';
  if(lazy)pic.loading='lazy';
  pic.onerror=()=>{pic.onerror=null;pic.src=new URL(covers.sky[1],root)};
  pic.src=key==='custom'?secureURL(a.cover):new URL(covers[key][1],root);
  art.append(pic);
  if(key==='channels'){
    // Decorative badges, never markup from the article.
    const icons=node('div','airmail');icons.setAttribute('aria-hidden','true');
    icons.innerHTML='<svg class="route" viewBox="0 0 400 240"><path d="M-5 212C80 211 71 60 163 101S188 208 163 173 253 77 264 86 322 184 410 42" stroke="#fff9dd" stroke-width="2.6" fill="none" stroke-dasharray="7 6"/></svg><i><svg viewBox="0 0 32 32"><path d="M3 15 28 5 24 27l-10-7 9-10-13 9Z" fill="#fff" stroke="white" stroke-width="1.4" stroke-linejoin="round"/></svg></i><i><svg viewBox="0 0 32 32"><path fill="white" fill-rule="evenodd" d="M16 3a13 13 0 1 1-7.4 23.7L3 28.5 4.5 22A13 13 0 0 1 16 3m0 6a7 7 0 0 0-5.8 11L10 23l3-.7A7 7 0 1 0 16 9"/></svg></i>';
    art.append(icons);
  }else if(key==='pilot'){
    const robot=node('img','print-pilot');
    robot.alt='';robot.src=new URL('images/console/face00.webp',root);
    art.append(robot);
  }
  return art;
}
function inline(el,text){
  const pattern=/\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)/g;
  let pos=0;
  for(const m of text.matchAll(pattern)){
    el.append(text.slice(pos,m.index));
    if(m[1])el.append(node('strong','',m[1]));
    else if(secureURL(m[3])){
      const a=node('a','',m[2]);a.href=secureURL(m[3]);a.target='_blank';a.rel='noopener noreferrer';
      el.append(a);
    }else el.append(m[0]);
    pos=m.index+m[0].length;
  }
  el.append(text.slice(pos));return el;
}
export function page(a){
  const sheet=node('article','paper');
  sheet.append(meta(a),node('h1','',a.title),node('p','standfirst',a.summary),cover(a));
  const copy=node('div','prose');
  let list=null,i=0;
  for(const raw of a.body.split(/\r?\n/)){
    const line=raw.trim();
    if(line.startsWith('- ')){
      if(!list){list=node('ul');copy.append(list)}
      list.append(inline(node('li'),line.slice(2)));continue;
    }
    list=null;
    if(!line)continue;
    const image=line.match(/^!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)$/);
    if(image&&secureURL(image[2])){
      const fig=node('figure'),pic=node('img');
      pic.alt=image[1];pic.loading='lazy';pic.referrerPolicy='no-referrer';
      pic.src=secureURL(image[2]);fig.append(pic);
      if(image[1])fig.append(node('figcaption','',image[1]));
      copy.append(fig);
    }else if(line.startsWith('## ')){
      const h=node('h2','',line.slice(3));h.id='part-'+(++i);copy.append(h);
    }else if(line.startsWith('> '))copy.append(inline(node('blockquote'),line.slice(2)));
    else copy.append(inline(node('p'),line));
  }
  sheet.append(copy,node('p','signed','Ник'));
  return sheet;
}
