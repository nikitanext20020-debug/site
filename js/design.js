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
    const source=[...document.querySelectorAll('#previews [data-photo]')].find(x=>x.dataset.photo.endsWith('/'+name+'.webp'));
    if(source)source.click();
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
let photos=[],current;
const dialog=document.querySelector('dialog');
document.addEventListener('click',e=>{
  const active=e.target.closest('[data-photo]');
  if(!active)return;
  photos=[...active.closest('.gallery').querySelectorAll('[data-photo]')];
  current=photos.indexOf(active);
  const controls=document.createElement('div');
  controls.className='photo-nav';
  controls.innerHTML='<button aria-label="Назад">←</button><span></span><button aria-label="Вперёд">→</button>';
  document.querySelector('#content').append(controls);
  controls.firstElementChild.onclick=()=>browse(-1);
  controls.lastElementChild.onclick=()=>browse(1);
  browse(0);
});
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
