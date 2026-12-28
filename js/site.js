'use strict';
const $ = selector => document.querySelector(selector);
const page = document.body.dataset.page;
const modal = $('dialog'), content = $('#content');
const menu = $('.menu');
const escapeText = text => String(text ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function url(value) {
  if (!value) return '';
  try {
    const link = new URL(value,location.href);
    if (link.protocol === 'https:' || link.origin === location.origin) return link.href;
  } catch {}
  return '';
}
function setMenu(open) {
  menu.setAttribute('aria-expanded',String(open));
  $('#nav').classList.toggle('open',open);
}
menu.onclick=()=>setMenu(!$('#nav').classList.contains('open'));
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && $('#nav').classList.contains('open')) {setMenu(false);menu.focus()}
});
document.addEventListener('click',e=>{if(!menu.contains(e.target))setMenu(false)});
function show(title,node,mode='') {
  modal.className=mode;
  $('#modal-heading').textContent=title;
  content.replaceChildren(node);
  modal.showModal();
}
$('.close').onclick=()=>modal.close();
modal.onclose=()=>{
  const video=$('dialog video');
  if(video){video.pause();video.removeAttribute('src');video.load()}
  content.replaceChildren();
};
modal.onclick=e=>{
  if(e.target===modal && !document.elementFromPoint(e.clientX,e.clientY)?.closest('#content,.dialog-bar'))modal.close();
};
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  const {demo,video,title,photo}=button.dataset;
  if(['neurocore','vpn'].includes(demo)){
    const frame=document.createElement('iframe');
    frame.title=button.getAttribute('aria-label');
    frame.src='labs/'+demo+'/index.html';
    show(frame.title,frame);
  } else if(video){
    const player=document.createElement('video');
    player.controls=true;player.playsInline=true;player.src=url(video);
    show(title,player);player.play().catch(()=>{});
  } else if(photo){
    const img=new Image();img.src=url(photo);img.alt=title;show(title,img);
  } else if(button.classList.contains('state')){
    const states=['Новая','В работе','Готово'];
    button.textContent=states[(states.indexOf(button.textContent)+1)%states.length];
    button.setAttribute('aria-label',button.textContent+'. Изменить статус: '+button.closest('tr').querySelector('th').textContent);
  } else if(button.hasAttribute('data-chat')) openChat();
});

const historyItems=[];
function openChat(){
  const box=document.createElement('div');
  box.innerHTML='<div id="messages" role="log" aria-label="Переписка"></div><form><textarea maxlength="1000" rows="3" required aria-label="Сообщение" placeholder="Например, как связать сайт с CRM?"></textarea><button class="btn primary">Отправить</button></form>';
  show('ИИ-консультант',box,'chat');
  const log=$('#messages'),form=$('.chat form'),input=$('.chat textarea'),send=$('.chat form button');
  function add(text,role){
    const p=document.createElement('p');p.textContent=text;
    if(role==='user')p.className='mine';
    log.append(p);log.scrollTop=log.scrollHeight;return p;
  }
  if(!historyItems.length)add('Что вы хотите автоматизировать?');
  historyItems.forEach(m=>add(m.content,m.role));input.focus();
  const controller=new AbortController();
  modal.addEventListener('close',()=>controller.abort(),{once:true});
  form.onsubmit=async e=>{
    e.preventDefault();
    const text=input.value.trim();
    if(!text||send.disabled)return;
    const message={role:'user',content:text};
    send.disabled=true;input.value='';add(text,'user');
    const status=add('Пишу ответ…');
    try{
      const response=await fetch('https://site-zsd.vercel.app/api/chat',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({messages:[...historyItems.slice(-10),message]}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(30000)])
      });
      if(response.status===429){status.textContent='Слишком много сообщений. Попробуйте через минуту.';input.value=text;return}
      if(!response.ok)throw Error();
      const {reply}=await response.json();
      if(typeof reply!=='string'||!reply.trim())throw Error();
      status.textContent=reply;historyItems.push(message,{role:'assistant',content:reply.slice(0,1000)});
      if(historyItems.length>12)historyItems.splice(0,2);
    }catch{
      status.textContent='Сейчас чат недоступен. Повторите попытку или напишите Никите в Telegram.';
      input.value=text;
    }finally{send.disabled=false;log.scrollTop=log.scrollHeight;if(modal.open)input.focus()}
  };
}

const icons={
  ai:'M12 2 4 7v10l8 5 8-5V7L12 2Zm0 0v9m8-4-8 4-8-4m0 10 8-6 8 6m-8-6v11',
  api:'M8 5 2 12l6 7m8-14 6 7-6 7M14 3l-4 18',
  local:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  bots:'M4 6h16v13H4zM12 2v4M8 11v2m8-2v2m-6 3h4M1 11v4m22-4v4',
  flow:'M3 4h6v6H3zM15 14h6v6h-6zM9 7h6q3 0 3 3v4M6 10v4q0 3 3 3h6',
  web:'M2 4h20v16H2zM2 9h20M6 6.5h1m2 0h1M8 9v11'
};
function icon(id){
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+(icons[id]||icons.flow)+'"/></svg>';
}
function render(data){
  const {site,services,stats}=data;
  const tg=/^@?[a-zA-Z0-9_]+$/.test(site.telegram)?'https://t.me/'+site.telegram.replace(/^@/,''):'https://t.me/pythonvoin';
  const esc=escapeText;
  const discuss=(label='')=>'<a href="'+tg+'?text='+encodeURIComponent('Здравствуйте! Интересует: '+label)+'">Обсудить ↗</a>';
  document.querySelectorAll('[data-tg]').forEach(a=>a.href=tg);
  document.querySelectorAll('[data-social]').forEach(a=>{a.href=url(site.social[a.dataset.social])||a.href});
  if(site.email){$('[data-email]').textContent=site.email;$('[data-email]').href='mailto:'+site.email}
  if(page==='index'){
    if(site.bio)$('.bio').textContent=site.bio;
    if(site.tagline && !$('#console'))$('h1').textContent=site.tagline;
    if(stats.subscribers)$('#subs').textContent=stats.subscribers;
    $('#channel').innerHTML=data.videos.filter(v=>url(v.url)).map(v=>'<a href="'+esc(url(v.url))+'">'+esc(v.title)+' ↗</a>').join('');
    $('.channel').hidden=!$('#channel').children.length;
  }
  const details=(s,i)=>'<details '+(!i?'open':'')+'><summary data-shape="'+esc(s.id)+'">'+icon(s.id)+esc(s.title)+'</summary><div><p>'+esc(s.description)+'</p><small>'+esc(s.tag)+'</small>'+discuss(s.title)+'</div></details>';
  if($('#directions'))$('#directions').innerHTML=services.filter(s=>s.category==='dev').map(details).join('');
  if(page==='dev'){
    $('#prices').innerHTML=data.dev_pricing.map(s=>'<details><summary>'+esc(s.title)+'</summary><div><p>'+esc(s.desc)+'</p><small>'+esc(s.price)+'</small>'+discuss(s.title)+'</div></details>').join('');
    const verified=data.dev_projects.filter(p=>p.images?.some(url)||(/^https:\/\//.test(p.link)&&!p.link.includes('nikitanext20020-debug/site')));
    $('#projects').hidden=!verified.length;
    $('#more').innerHTML=verified.map(p=>'<article><h3>'+esc(p.title)+'</h3><p>'+esc(p.description)+'</p>'+(p.images||[]).filter(url).map(src=>photo(src,p.title)).join('')+(url(p.link)?'<a href="'+esc(url(p.link))+'">Открыть проект ↗</a>':'')+'</article>').join('');
  }
  function photo(src,title,thumb){
    return '<button data-photo="'+esc(url(src))+'" data-title="'+esc(title)+'"><img loading="lazy" width="640" height="360" alt="'+esc(title)+'" src="'+esc(url(thumb)||url(src))+'"></button>';
  }
  if(page==='design'){
    const groups={previews:'previews',marketplaces:'cards',banners:'banners',logos:'logos'};
    $('#galleries').innerHTML=Object.entries(groups).map(([id,category])=>{
      const s=services.find(s=>s.category==='design'&&s.link==='#'+id);
      const works=data.design_gallery.filter(item=>item.category===category&&url(item.image));
      if(!works.length)return '';
      const name=s?.title||category;
      return '<section class="block" id="'+id+'"><div class="section-title"><h2>'+esc(name)+'</h2><span class="price">'+esc(s?.price)+'</span>'+discuss(name)+'</div><p>'+esc(s?.description)+'</p><div class="gallery">'+works.map((w,i)=>photo(w.image,(w.caption||name)+' · '+(i+1),w.thumb)).join('')+'</div></section>';
    }).join('');
    $('#reviews').hidden=!data.testimonials?.length;
    $('#reviews>div').innerHTML=(data.testimonials||[]).map(t=>'<blockquote><p>'+esc(t.text)+'</p><cite>'+esc(t.author)+' · '+esc(t.role)+'</cite></blockquote>').join('');
  }
  if(page==='montage'){
    $('#editing').innerHTML=services.filter(s=>s.category==='montage').map((s,i)=>details({...s,tag:s.price+' · '+s.tag},i)).join('');
    $('#clips').innerHTML=data.montage_gallery.filter(c=>url(c.url)).map(c=>{
      const poster=c.poster||'videos/Nikita.webp';
      return '<button data-video="'+esc(url(c.url))+'" data-title="'+esc(c.name)+'"><span class="poster"><img loading="lazy" width="640" height="360" alt="" src="'+esc(url(poster))+'"><span aria-hidden="true">▶</span></span><strong>'+esc(c.name)+'</strong></button>';
    }).join('');
  }
  if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
fetch('data/portfolio.json').then(r=>r.json()).then(render).catch(()=>{
  const alert=document.createElement('p');alert.role='alert';
  alert.textContent='Не удалось загрузить каталог. Обновите страницу или напишите в Telegram.';
  $('main').append(alert);
});

if(['nikitos404.ru','www.nikitos404.ru'].includes(location.hostname)){
  const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0||'ontouchstart' in window;
  const id=110488231;
  window.ym=function(){(window.ym.a ||= []).push(arguments)};
  window.ym.l=Date.now();
  window.ym(id,'init',{ssr:true,webvisor:!touch,clickmap:!touch,trackLinks:true,accurateTrackBounce:true,ecommerce:'dataLayer',referrer:document.referrer,url:location.href});
  const script=document.createElement('script');
  script.async=true;script.src='https://mc.yandex.ru/metrika/tag.js?id='+id;document.head.append(script);
}
