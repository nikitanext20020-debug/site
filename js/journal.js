import {node,cover,meta,page,getCatalog} from './paper.js?v=1';
const $=s=>document.querySelector(s);
const home=document.body.dataset.page==='index';
const params=new URLSearchParams(location.search);
const link=a=>'articles.html?post='+encodeURIComponent(a.slug);
function row(a){
  const entry=node('a','note-link');entry.href=link(a);
  const intro=node('div','note-text');
  intro.append(meta(a),node(home?'h3':'h2','',a.title));
  if(!home)intro.append(node('p','',a.summary));
  const arrow=node('span','go-note','↗');arrow.setAttribute('aria-hidden','true');
  entry.append(cover(a,true),intro,arrow);
  return entry;
}
function magazine(articles){
  $('#journal').hidden=false;
  const book=$('.spread'),controls=$('.leaf-controls');
  let index=0,down=null;
  for(let i=0;i<11;i++)$('.binding').append(node('i'));
  function turn(dir=0){
    index=(index+dir+articles.length)%articles.length;
    const a=articles[index],num=n=>String(n).padStart(2,'0');
    $('#position').textContent=num(index+1)+' / '+num(articles.length);
    book.href=link(a);
    const left=node('div','leaf-left'),right=node('div','leaf-right');
    left.append(meta(a),node('h2','',a.title),node('p','',a.summary),node('span','read-note','Читать статью  ↗'));
    const photo=node('div','instant');
    const caption=node('div','handnote','Из блокнота Ника');
    caption.append(node('span','','№ '+num(articles.length-index)));
    photo.append(cover(a),caption);right.append(photo);
    book.replaceChildren(left,right);
    if(dir&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const flip=dir>0?right:left;
      flip.animate([{transform:'perspective(900px) rotateY('+(dir*-52)+'deg)',opacity:.28},{transform:'none',opacity:1}],{duration:420,easing:'cubic-bezier(.16,.76,.29,1)'});
      (dir>0?left:right).animate([{opacity:.3},{opacity:1}],{duration:330});
    }
  }
  controls.hidden=articles.length<2;
  controls.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>turn(i?1:-1));
  $('.issue').addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1)}
  });
  book.ontouchstart=e=>{down=e.touches.length===1?e.touches[0]:null};
  book.ontouchend=e=>{
    if(!down)return;
    const x=e.changedTouches[0].clientX-down.clientX,y=e.changedTouches[0].clientY-down.clientY;
    if(Math.abs(x)>46&&Math.abs(x)>2*Math.abs(y)){if(e.cancelable)e.preventDefault();turn(x<0?1:-1)}
    down=null;
  };
  turn();
  let topic='';
  const search=$('#search'),tabs=$('#topics');
  const normalize=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е');
  function filter(){
    const term=normalize(search.value.trim());
    const result=articles.filter(a=>(!topic||a.category===topic)&&normalize([a.title,a.summary,a.body,a.category].join(' ')).includes(term));
    $('#story-list').replaceChildren(...result.map(row));
    $('#no-results').hidden=!!result.length;
    for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.value===topic));
  }
  for(const category of ['',...new Set(articles.map(a=>a.category))]){
    const b=node('button','',category||'Все статьи');b.value=category;
    b.onclick=()=>{topic=category;filter()};tabs.append(b);
  }
  search.oninput=filter;
  $('#no-results button').onclick=()=>{topic=search.value='';filter();search.focus()};
  filter();
}
function read(a,next){
  document.title=a.title+' — Ник';
  $('meta[name=description]').content=a.summary;
  $('meta[property="og:title"]').content=document.title;
  $('meta[property="og:description"]').content=a.summary;
  $('meta[property="og:type"]').content='article';
  $('link[rel=canonical]').href=$('meta[property="og:url"]').content=new URL(link(a),'https://nikitos404.ru/').href;
  const reader=$('#reader'),sheet=page(a);
  const tools=node('div','reader-tools'),back=node('a','','← Все статьи'),copy=node('button','','Скопировать ссылку');
  back.href='articles.html';tools.append(back,copy);
  copy.onclick=async()=>{
    const url=new URL(link(a),location.href).href;
    try{await navigator.clipboard.writeText(url);copy.textContent='Ссылка скопирована';setTimeout(()=>copy.textContent='Скопировать ссылку',2000)}
    catch{prompt('Ссылка на статью',url)}
  };
  const progress=node('div','reading-line');progress.setAttribute('aria-hidden','true');
  reader.append(tools,sheet,progress);reader.hidden=false;
  if(next){
    const more=node('div','next-note');more.append(node('span','','Читать дальше'),row(next));reader.append(more);
  }
  function update(){
    const rect=sheet.getBoundingClientRect();
    progress.style.transform='scaleX('+Math.min(1,Math.max(0,-rect.top/Math.max(1,rect.height-innerHeight)))+')';
  }
  addEventListener('scroll',update,{passive:true});addEventListener('resize',update);update();
}
function status(text){
  const box=$('#load-status');box.hidden=false;
  const back=node('a','','Все статьи →');back.href='articles.html';
  box.replaceChildren(text+' ',back);
}
async function load(){
  const response=await fetch('data/articles.json',{cache:'no-cache'});
  if(!response.ok)throw Error('catalog');
  const articles=getCatalog(await response.json());
  if(home){
    $('#recent').replaceChildren(...articles.slice(0,3).map(row));
    $('#notes').hidden=!articles.length;return;
  }
  $('#load-status').hidden=true;
  if(!articles.length)return status('Пока нет опубликованных статей.');
  if(params.has('post')){
    const i=articles.findIndex(a=>a.slug===params.get('post'));
    if(i<0){status('Статья не найдена.');return}
    read(articles[i],articles.length>1?articles[(i+1)%articles.length]:null);
  }else magazine(articles);
  if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'});
}
load().catch(()=>{if(!home)status('Журнал не загрузился. Попробуйте ещё раз.')});
