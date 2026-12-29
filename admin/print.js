// Print a self-contained issue using the same DOM renderer as the editor.
import {node,getCatalog,link,page,row,spread} from '../js/paper.js?v=2';

const site='https://nikitos404.ru/';
const root=new URL('../',import.meta.url).href;
function html(doc,prefix=''){
  for(const el of doc.querySelectorAll('[src],[href]')){
    if(el.rel==='canonical')continue;
    const attr=el.hasAttribute('src')?'src':'href';
    let value=el.getAttribute(attr);
    if(value.startsWith(root))value=value.slice(root.length);
    if(!/^([a-z]+:|#|\/)/i.test(value))el.setAttribute(attr,prefix+(value==='./'&&prefix?'':value));
  }
  return '<!doctype html>\n'+doc.documentElement.outerHTML.replace(/^ +$/gm,'')+'\n';
}

function printPost(doc,a,next){
  const url=site+link(a);
  const title=a.title+' — Nik';
  const reader=node('div');reader.id='reader';
  const tools=node('div','reader-tools'),back=node('a','','← Все статьи'),copy=node('button','','Скопировать ссылку');
  back.href='articles.html';copy.hidden=true;tools.append(back,copy);
  const progress=node('div','reading-line');progress.hidden=true;progress.setAttribute('aria-hidden','true');
  const sheet=page(a);
  const art=sheet.querySelector('.print-art img').src;
  const image=art.startsWith(root)?site+art.slice(root.length):art;
  reader.append(tools,sheet,progress);
  if(next){
    const more=node('div','next-note');
    more.append(node('span','','Читать дальше'),row(next));reader.append(more);
  }
  const clouds=node('div','bank');clouds.setAttribute('aria-hidden','true');
  doc.body.dataset.page='post';
  doc.querySelector('main').replaceChildren(reader,clouds);
  doc.title=title;
  doc.querySelector('link[rel=canonical]').href=url;
  doc.querySelector('meta[name=description]').content=a.summary;
  doc.querySelector('meta[name=keywords]').remove();
  doc.querySelector('meta[property="og:type"]').content='article';
  doc.querySelector('meta[property="og:url"]').content=url;
  for(const name of ['type','width','height'])doc.querySelector('meta[property="og:image:'+name+'"]')?.remove();
  for(const [name,value] of Object.entries({title,description:a.summary,image,'image:alt':a.title})){
    doc.querySelector('meta[property="og:'+name+'"]').content=value;
    doc.querySelector('meta[name="twitter:'+name+'"]').content=value;
  }
  const ld=doc.createElement('script');
  ld.type='application/ld+json';
  ld.textContent=JSON.stringify({
    '@context':'https://schema.org','@type':'BlogPosting',headline:a.title,description:a.summary,
    mainEntityOfPage:url,url,image,datePublished:a.date,articleSection:a.category,inLanguage:'ru',
    author:{'@type':'Person',name:'Никита Мищенко',url:site+'#about'}
  }).replaceAll('<','\\u003c');
  doc.head.append(ld);
  return html(doc,'../');
}

function sitemap(source,articles){
  const doc=new DOMParser().parseFromString(source,'application/xml');
  const set=doc.documentElement;
  if(set.localName!=='urlset'||!set.querySelector('loc'))throw Error('Проверьте sitemap.xml.');
  for(const item of set.querySelectorAll('url')){
    if(item.querySelector('loc').textContent.startsWith(site+'articles/'))item.remove();
  }
  const entries=[...set.children];
  for(const a of articles){
    const item=doc.createElementNS(set.namespaceURI,'url');
    const loc=doc.createElementNS(set.namespaceURI,'loc');
    loc.textContent=site+link(a);item.append(loc);entries.push(item);
  }
  set.replaceChildren();
  for(const entry of entries)set.append('\n  ',entry);
  set.append('\n');
  return '<?xml version="1.0" encoding="UTF-8"?>\n'+new XMLSerializer().serializeToString(set)+'\n';
}

export function printIssue(data,template,xml){
  const articles=getCatalog(data);
  const doc=new DOMParser().parseFromString(template.trim(),'text/html');
  const list=doc.querySelector('#story-list'),book=doc.querySelector('.spread');
  if(!list||!book||!articles.length||doc.querySelector('#journal')?.hidden)throw Error('Нужен шаблон статического журнала и хотя бы одна статья.');
  const files={'data/articles.json':JSON.stringify(articles,null,2)+'\n','sitemap.xml':sitemap(xml,articles)};
  const shell=doc.cloneNode(true);
  shell.querySelector('main').replaceChildren();
  for(const [i,a] of articles.entries()){
    const next=articles.length>1?articles[(i+1)%articles.length]:null;
    files[link(a)]=printPost(shell.cloneNode(true),a,next);
  }
  list.replaceChildren(...articles.map(a=>row(a)));
  spread(book,articles[0],0,articles.length);
  files['articles.html']=html(doc);
  return files;
}
