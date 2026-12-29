// Render with the site's own editor; keep the queue out of the Pages build.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

process.chdir(path.resolve(__dirname, '../..'));
const read = file => fs.readFileSync(file, 'utf8');
const queueFile = '.github/journal/queue.json';
const state = JSON.parse(read(queueFile));
const published = JSON.parse(read('data/articles.json'));
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' }).format(new Date());
const rebuild = process.argv[2] === '--rebuild';
const check = process.argv[2] === '--check';
const origin = 'https://nikitos404.ru';
const slugOK = slug => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
const normalize = s => s.toLowerCase().replaceAll('ё', 'е').replace(/[^a-zа-я0-9]/g, '');

async function render(articles) {
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome'});
  try {
    const page = await browser.newPage();
    // Only the two local ES modules and a blank document are needed. No web requests.
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8">' });
      if (['/admin/print.js', '/js/paper.js'].includes(url.pathname)) {
        return route.fulfill({ contentType: 'application/javascript', body: read(url.pathname.slice(1)) });
      }
      return route.abort();
    });
    await page.goto(origin);
    return await page.evaluate(async ({articles, template, xml}) => {
      const {printIssue} = await import('/admin/print.js');
      const files = printIssue(articles,template,xml);
      const parser = new DOMParser();
      const journal = parser.parseFromString(files['articles.html'],'text/html');
      const links = [...journal.querySelectorAll('#story-list a')].map(a=>a.getAttribute('href'));
      const map = parser.parseFromString(files['sitemap.xml'],'application/xml');
      const locs = [...map.querySelectorAll('loc')].map(n=>n.textContent);
      if (links.length!==articles.length || new Set(locs).size!==locs.length) throw Error('Bad index or sitemap');
      for (const article of articles) {
        const name = 'articles/'+article.slug+'.html';
        const post = parser.parseFromString(files[name],'text/html');
        const url = location.origin+'/'+name;
        if (!links.includes(name) || !locs.includes(url) || post.querySelector('link[rel="canonical"]')?.href!==url ||
            post.querySelector('h1')?.textContent!==article.title || !post.querySelector('.prose')?.textContent.trim()) {
          throw Error('Incomplete static HTML: '+name);
        }
      }
      return files;
    }, { articles, template: read('articles.html'), xml: read('sitemap.xml') });
  } finally { await browser.close(); }
}

function report(slug) {
  console.log(today, slug, 'remaining='+state.queue.length);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'slug='+slug+'\n');
  if (state.queue.length < 4) console.log('::warning::Осталось статей: '+state.queue.length);
}

async function run() {
  assert(process.argv.length===2 || ((check || rebuild) && process.argv.length===3));
  assert(Array.isArray(state.queue));
  if (!rebuild && state.last) {
    assert(slugOK(state.last.slug) && state.last.date<=today);
    if (!check && state.last.date===today) {
      assert(published.some(a=>a.slug===state.last.slug), 'Last issue missing, check manual edits');
      console.log('Already released');
      return report(state.last.slug);
    }
  }
  assert(rebuild || state.queue.length, 'Очередь пуста. Добавьте новую статью.');
  const known = ['slug','title','body'].map(field=>new Set(published.map(a=>normalize(a[field]))));
  const pending = state.queue.map(item => {
    const {slug,title,summary,body,cover,category} = item;
    assert(slugOK(slug) && !fs.existsSync('articles/'+slug+'.html'), 'Invalid or occupied slug: '+slug);
    assert(title.trim().length>=15 && summary.trim().length>=60 && body.trim().length>=900 && body.includes('## '), slug+': incomplete text');
    assert(['Разработка','Автоматизация','Нейросети','Дизайн','Монтаж','За кадром'].includes(category));
    assert(/^[a-z]+$/.test(cover), 'Choose a local cover');
    [slug,title,body].forEach((value,i)=>{
      const key=normalize(value);
      assert(!known[i].has(key), 'Duplicate slug, title or text: '+slug);
      known[i].add(key);
    });
    for (const [,url] of body.matchAll(/\]\((https:\/\/nikitos404\.ru\/[^)\s]+)\)/g)) {
      const {pathname,hash}=new URL(url);
      const file=pathname.slice(1)||'index.html';
      assert(fs.existsSync(file) && (!hash || read(file).includes('id="'+hash.slice(1)+'"')),url);
    }
    return {slug,title,category,summary,body,cover,date:today};
  });
  const first = pending[0];
  const files = await render(rebuild ? published : [...(check?pending:[first]), ...published]);
  if (check) {
    console.log('Validated '+pending.length+' queued and '+published.length+' published articles; no writes');
    return;
  }
  for(const [file,text] of Object.entries(files)) {
    assert(['data/articles.json','articles.html','sitemap.xml'].includes(file) || /^articles\/[a-z0-9-]+\.html$/.test(file));
    if (!fs.existsSync(file) || read(file)!==text) fs.writeFileSync(file,text);
  }
  if(rebuild){console.log("Rebuilt "+published.length+" published articles");return;}
  state.last = {date:today,slug:first.slug};
  state.queue.shift();
  fs.writeFileSync(queueFile,JSON.stringify(state,null,2)+'\n');
  report(first.slug);
}
run().catch(e=>{ console.error(e); process.exitCode=1; });
