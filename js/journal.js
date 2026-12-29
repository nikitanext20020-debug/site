import {node,getCatalog,num,row,spread} from './paper.js?v=2';
const $=s=>document.querySelector(s);
const home=document.body.dataset.page==='index';
const params=new URLSearchParams(location.search);
function magazine(articles){
  $('.catalog-tools').hidden=false;
  const book=$('.spread'),controls=$('.leaf-controls');
  let index=0,down=null;
  for(let i=0;i<11;i++)$('.binding').append(node('i'));
  function turn(dir=0){
    index=(index+dir+articles.length)%articles.length;
    const a=articles[index];
    $('#position').textContent=num(index+1)+' / '+num(articles.length);
    const {left,right}=spread(book,a,index,articles.length);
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
    $('#story-list').replaceChildren(...result.map(a=>row(a)));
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
function read(){
  const sheet=$('.paper'),progress=$('.reading-line'),copy=$('.reader-tools button');
  copy.hidden=false;
  copy.onclick=async()=>{
    const url=new URL(location.pathname,location.href).href;
    try{await navigator.clipboard.writeText(url);copy.textContent='Ссылка скопирована';setTimeout(()=>copy.textContent='Скопировать ссылку',2000)}
    catch{prompt('Ссылка на статью',url)}
  };
  progress.hidden=false;
  function update(){
    const rect=sheet.getBoundingClientRect();
    progress.style.transform='scaleX('+Math.min(1,Math.max(0,-rect.top/Math.max(1,rect.height-innerHeight)))+')';
  }
  addEventListener('scroll',update,{passive:true});addEventListener('resize',update);update();
}
async function load(){
  const response=await fetch('data/articles.json',{cache:'no-cache'});
  if(!response.ok)return;
  const articles=getCatalog(await response.json());
  if(home){
    $('#recent').replaceChildren(...articles.slice(0,3).map(a=>row(a,true)));
    $('#notes').hidden=!articles.length;
  }else if(articles.length)magazine(articles);
}
if(document.body.dataset.page==='post')read();
else{
  // Resolve old bookmarks using real static links, even if the catalog is unavailable.
  const slug=params.get('post');
  const target=slug&&!home&&[...document.querySelectorAll('#story-list a')].find(a=>a.getAttribute('href')==='articles/'+slug+'.html');
  if(target)location.replace(target.href+location.hash);
  else{
    if(slug&&!home)$('#load-status').hidden=false;
    load().catch(()=>{}); // The printed issue remains readable offline.
  }
}
