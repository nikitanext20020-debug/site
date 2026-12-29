import {node,cover,topics,covers,page,minutes,getCatalog,secureURL} from '../js/paper.js?v=2';
import {printIssue} from './print.js?v=2';

const $=s=>document.querySelector(s);
const form=$('#form'), f=form.elements, small=matchMedia('(max-width:890px)');
const prefix='nik-article-', lastKey='nik-editor-active';
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const newId=()=>Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('');
let drafts=[],active,unsaved=false,posts=null,sha='',config;
try{config=JSON.parse(sessionStorage.getItem('nik-cms-cfg'))}catch{}
const connected=!!(config?.token&&config.owner&&config.repo&&config.branch);
const target=connected?config.owner+'/'+config.repo+' · '+config.branch:'';
const repo=connected?'https://api.github.com/repos/'+encodeURIComponent(config.owner)+'/'+encodeURIComponent(config.repo):'';
const api=repo+'/contents/data/articles.json';
function notice(text='',ok=false){
  const n=$('#notice');n.hidden=!text;n.textContent=text;n.classList.toggle('ok',ok);
}
for(const t of topics)f.category.add(new Option(t,t));
for(const [id,[title]] of Object.entries(covers))f.art.add(new Option(title,id));
f.art.add(new Option('Своя ссылка','custom'));
function resize(){
  for(const field of form.querySelectorAll('textarea')){
    field.style.height='auto';
    field.style.height=field.scrollHeight+2+'px';
  }
  $('#length').textContent=f.body.value.trim()?minutes(f.body.value)+' чтения':'';
}
function paint(){
  const custom=f.art.value==='custom';
  f.image.hidden=f.image.disabled=!custom;f.image.required=custom;
  const key=custom?secureURL(f.image.value.trim()):f.art.value;
  $('#sample').replaceChildren(cover({cover:key||'sky'}));
}
function current(){
  return {title:f.title.value,summary:f.summary.value,body:f.body.value,category:f.category.value,date:f.date.value,
    cover:f.art.value==='custom'?f.image.value.trim():f.art.value};
}
function libraries(){
  const area=$('#drafts');
  area.replaceChildren();
  if(!drafts.length)area.append(node('p','','Здесь появится первый черновик.'));
  for(const d of drafts){
    const button=node('button','',d.data.title.trim()||'Без названия');
    if(d.id===active.id)button.setAttribute('aria-current','true');
    button.onclick=()=>openDraft(d);area.append(button);
  }
  $('#discard').disabled=!drafts.some(d=>d.id===active.id);
  if(!posts)return;
  const journal=$('#published');
  journal.replaceChildren();
  for(const a of posts){
    const button=node('button','',a.title);button.title='Редактировать статью';
    button.onclick=()=>openDraft(drafts.find(d=>d.base?.slug===a.slug)||{id:newId(),data:a,base:a,slug:a.slug});
    journal.append(button);
  }
}
function remember(id){
  try{sessionStorage.setItem(lastKey,id)}catch{}
}
function openDraft(record,initial=false){
  if(unsaved&&!confirm('Черновик не сохранился. Перейти и потерять изменения?'))return;
  active=record||{id:newId(),data:{title:'',body:'',summary:'',date:today(),category:topics[0],cover:'lake'}};
  const a=active.data;
  for(const key of ['title','body','summary','date','category'])f[key].value=a[key];
  f.art.value=Object.hasOwn(covers,a.cover)?a.cover:'custom';
  f.image.value=f.art.value==='custom'?a.cover:'';
  $('#slug').value=active.slug||'';
  unsaved=false;notice();remember(active.id);resize();paint();libraries();
  $('#saved').textContent=active.saved?'Черновик сохранён':active.base?'Редактирование статьи':'Новый черновик';
  if(!initial){$('#library').open=!small.matches;scrollTo(0,0);f.title.focus({preventScroll:true})}
}
function saveDraft(){
  const data=current();
  if(!active.saved&&!active.base&&!data.body&&!data.title&&!data.summary)return;
  const old=drafts.findIndex(d=>d.id===active.id);
  const next={...active,data,saved:Date.now()};
  try{
    const disk=JSON.parse(localStorage.getItem(prefix+active.id));
    if(active.saved&&disk?.saved!==active.saved){
      next.id=newId();
      notice('Черновик менялся в другой вкладке. Для текущего текста сохранена отдельная копия.');
    }
    localStorage.setItem(prefix+next.id,JSON.stringify(next));
    unsaved=false;$('#saved').textContent='Черновик сохранён';
  }catch{
    unsaved=true;$('#saved').textContent='Не сохранено';
    notice('Браузер не смог сохранить черновик. Скачайте текст, прежде чем закрывать страницу.');
  }
  active=next;remember(next.id);
  if(old>=0&&drafts[old].id===next.id)drafts.splice(old,1);
  drafts.unshift(next);libraries();
}
form.onsubmit=e=>e.preventDefault();
form.oninput=e=>{
  if(e.target===f.art)paint();
  if(e.target.tagName==='TEXTAREA')resize();
  saveDraft();
};
f.image.onchange=paint;
addEventListener('resize',resize);
document.fonts.ready.then(resize);
small.onchange=()=>{$('#library').open=!small.matches};
$('#library').open=!small.matches;
addEventListener('beforeunload',e=>{if(unsaved){e.preventDefault();e.returnValue=''}});
$('#create').onclick=()=>openDraft();
function forget(){
  const entry=JSON.parse(localStorage.getItem(prefix+active.id));
  if(entry&&entry.saved!==active.saved)throw Error('Черновик изменён в другой вкладке. Обновите страницу.');
  localStorage.removeItem(prefix+active.id);
  drafts=drafts.filter(d=>d.id!==active.id);unsaved=false;openDraft();
}
$('#discard').onclick=()=>{
  if(confirm('Удалить этот черновик из браузера? Статья на сайте не изменится.')){
    try{forget()}catch(e){notice(e.message)}
  }
};
for(const b of document.querySelectorAll('[data-style]'))b.onclick=()=>{
  const text=f.body,mode=b.dataset.style;
  let start=text.selectionStart,end=text.selectionEnd;
  const selection=text.value.slice(start,end);
  let replacement;
  if(mode==='bold')replacement='**'+(selection||'текст')+'**';
  else if(mode==='link'||mode==='picture'){
    const url=prompt(mode==='link'?'Адрес ссылки (https://)':'Адрес изображения (https://)','https://');
    if(!url)return;
    if(!secureURL(url)){notice('Для ссылки нужен адрес с https://');return}
    const href=secureURL(url).replaceAll(')','%29');
    if(mode==='picture'){
      const alt=prompt('Что изображено на снимке?',selection);
      if(alt===null)return;
      replacement=(start?'\n\n':'')+'!['+alt.replace(/[\]\n]/g,' ')+']('+href+')\n\n';
    }else replacement='['+(selection||'ссылка')+']('+href+')';
  }else{
    start=text.value.lastIndexOf('\n',start-1)+1;
    const mark={h:'## ',quote:'> ',list:'- '}[mode];
    const lines=(text.value.slice(start,end)||'').split('\n');
    const remove=lines.every(line=>line.startsWith(mark));
    replacement=lines.map(line=>remove?line.slice(mark.length):mark+line).join('\n');
  }
  text.setRangeText(replacement,start,end,'end');
  text.focus();
  if(!selection&&['bold','link'].includes(mode))text.setSelectionRange(start+(mode==='bold'?2:1),start+7);
  resize();saveDraft();
};
function draft(){
  const a=current();
  for(const k of ['title','summary','body'])a[k]=a[k].trim();
  return a;
}
function validate(){
  for(const key of ['title','summary','body']){
    const field=f[key];
    field.setCustomValidity(field.value.trim()?'':'Заполните поле.');
    field.oninput=()=>field.setCustomValidity('');
  }
  f.image.setCustomValidity(!f.image.hidden&&!secureURL(f.image.value.trim())?'Введите адрес изображения с https://':'');
  if(!form.reportValidity())return false;
  return true;
}
$('#preview').onclick=()=>{
  if(!validate())return;
  $('#print').replaceChildren(page(draft()));
  $('#proof').showModal();$('#proof').scrollTop=0;
};
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
function download(name,value,mime){
  const a=node('a');
  a.href=URL.createObjectURL(new Blob([value],{type:mime}));a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('#download').onclick=()=>{
  const a=draft();
  download('article.md',['# '+a.title,a.category+' · '+a.date,a.summary,a.body].join('\n\n'),'text/markdown;charset=utf-8');
};
function slugify(text){
  const alphabet='абвгдеёжзийклмнопрстуфхцчшщъыьэюя';
  const map=['a','b','v','g','d','e','yo','zh','z','i','y','k','l','m','n','o','p','r','s','t','u','f','h','ts','ch','sh','shch','','y','','e','yu','ya'];
  return text.toLowerCase().replace(/[а-яё]/g,c=>map[alphabet.indexOf(c)]).replace(/[^a-z0-9]+/g,'-').slice(0,70).replace(/^-|-$/g,'')||'post-'+active.id;
}
$('#slug').oninput=()=>{
  if(active.base)return;
  active.slug=$('#slug').value.trim();saveDraft();
};
$('#publish').onclick=()=>{
  if(!validate())return;
  $('#slug').value=active.base?.slug||active.slug||slugify(f.title.value);
  $('#slug').readOnly=!!active.base;
  $('#sending-title').textContent=draft().title;
  $('#destination').textContent=connected?'GitHub: '+target+'. Одним коммитом обновятся журнал, страницы статей, каталог и sitemap.xml. Доступность на сайте зависит от ветки публикации.':'Войдите в CMS и откройте «Статьи» в этой же вкладке. До подтверждения текст останется черновиком.';
  $('#send-status').textContent=posts?'':'Каталог недоступен. Обновите страницу перед публикацией.';
  $('#login').hidden=connected;$('#commit').hidden=!connected;
  $('#commit').disabled=$('#export').disabled=!posts;
  $('#commit').textContent=(active.base?'Обновить в ':'Записать в ')+(config?.branch||'GitHub');
  $('#confirm').showModal();$('#confirm').scrollTop=0;
};
function buildCatalog(){
  const slug=$('#slug').value.trim();
  if(!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug))throw Error('В адресе нужны латинские буквы в нижнем регистре, цифры или дефис.');
  const found=posts.find(p=>p.slug===slug);
  if(active.base){
    if(slug!==active.base.slug||JSON.stringify(found)!==JSON.stringify(active.base))throw Error('Статья изменилась в журнале. Скачайте текст и сравните с последней версией.');
  }else if(found)throw Error('Адрес уже занят. Измените его.');
  const entry={...found,...draft(),slug};
  const data=getCatalog(found?posts.map(p=>p===found?entry:p):[entry,...posts]);
  return {data,text:JSON.stringify(data,null,2)+'\n'};
}
$('#export').onclick=()=>{
  try{download('articles.json',buildCatalog().text,'application/json')}
  catch(e){$('#send-status').textContent=e.message}
};
function headers(){
  return {Authorization:'Bearer '+config.token,Accept:'application/vnd.github+json'};
}
async function github(path,method='GET',body){
  const res=await fetch(repo+path,{method,headers:{...headers(),'Content-Type':'application/json'},
    cache:'no-store',body:body&&JSON.stringify(body)});
  if(res.status===409||res.status===422)throw Error('Ветка изменилась или запись отклонена. Обновите редактор. Черновик сохранён.');
  if(!res.ok)throw Error('Ошибка GitHub ('+res.status+'). Проверьте ветку и право записи.');
  return res.json();
}
function decode(file){
  return new TextDecoder().decode(Uint8Array.from(atob(file.content),c=>c.charCodeAt(0)));
}
// Build against one snapshot; concurrent updates must not be overwritten.
async function publish(data,slug){
  const branch=config.branch.split('/').map(encodeURIComponent).join('/');
  const head=(await github('/git/ref/heads/'+branch)).object.sha;
  const [base,catalog,template,map]=await Promise.all([
    github('/git/commits/'+head),...['data/articles.json','articles.html','sitemap.xml'].map(
      path=>github('/contents/'+path+'?ref='+head))
  ]);
  if(catalog.sha!==sha)throw Error('Журнал изменился в другой вкладке. Обновите редактор. Черновик сохранён.');
  const files=printIssue(data,decode(template),decode(map));
  const tree=Object.entries(files).map(([path,content])=>({path,mode:'100644',type:'blob',content}));
  const next=await github('/git/trees','POST',{base_tree:base.tree.sha,tree});
  const commit=await github('/git/commits','POST',{message:'journal: '+slug,tree:next.sha,parents:[head]});
  const updated=await github('/contents/data/articles.json?ref='+commit.sha);
  await github('/git/refs/heads/'+branch,'PATCH',{sha:commit.sha,force:false});
  return updated.sha;
}
let busy=false;
$('#confirm').oncancel=e=>{if(busy)e.preventDefault()};
$('#commit').onclick=async()=>{
  if(!connected||!sha||busy)return;
  const dialog=$('#confirm'),status=$('#send-status');
  try{
    const {data,text}=buildCatalog();
    busy=true;
    for(const b of dialog.querySelectorAll('input,button'))b.disabled=true;
    status.textContent='Сохраняю статью в GitHub…';
    const bytes=new TextEncoder().encode(text);
    if(bytes.length>950000)throw Error('Для публикации через редактор каталог слишком большой. Скачайте его для ручного сохранения.');
    sha=await publish(data,$('#slug').value.trim());posts=data;
    dialog.close();
    try{forget();notice('Записано в '+target+'. Проверьте публикацию после обновления сайта.',true)}
    catch{notice('Записано в GitHub. Локальную копию оставил: она могла измениться в другой вкладке.')}
  }catch(e){status.textContent=e.name==='TypeError'?'Нет подтверждения от GitHub. Проверьте соединение и ветку перед повтором.':e.message}
  finally{busy=false;for(const b of dialog.querySelectorAll('input,button'))b.disabled=false}
};
async function load(){
  let last;
  try{
    last=sessionStorage.getItem(lastKey);
    for(const k of Object.keys(localStorage).filter(k=>k.startsWith(prefix))){
      const item=JSON.parse(localStorage.getItem(k));
      if(item?.data&&item.id&&item.saved)drafts.push(item);
    }
    drafts.sort((a,b)=>b.saved-a.saved);
  }catch{ $('#saved').textContent='Хранилище недоступно' }
  openDraft(drafts.find(d=>d.id===last),true);
  if(connected)$('#account').textContent=target+' · Настройки →';
  try{
    const result=connected?await fetch(api+'?ref='+encodeURIComponent(config.branch),{headers:headers(),cache:'no-store'}):
      await fetch('../data/articles.json',{cache:'no-cache'});
    if(!result.ok)throw Error('Не удалось загрузить каталог ('+result.status+').');
    const json=await result.json();
    if(connected){
      posts=getCatalog(JSON.parse(decode(json)));sha=json.sha;
    }else posts=getCatalog(json);
    libraries();
  }catch{
    $('#published').textContent=connected?'Файл data/articles.json недоступен. Проверьте, что в выбранной ветке есть журнал.':'Каталог недоступен. Можно продолжать писать черновик.';
  }
}
load();
