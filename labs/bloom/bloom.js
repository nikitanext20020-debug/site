const view=document.querySelector('#view');
const groups=Object.keys(catalog);
const days=Array.from({length:7},(_,i)=>{
  const d=new Date();d.setDate(d.getDate()+i+1);
  return d.toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'long'});
});
const slots=[['10:00','13:30','16:00'],['11:00','14:00','17:00'],['09:30','12:00','15:00']];
const price=value=>value.toLocaleString('ru-RU')+' ₽';
let group=0,service,day=0,time;
function display(content,move=true){
  view.innerHTML=content;
  if(move){
    view.querySelector('h2').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
}
function select(label,values,index){
  return '<select aria-label="'+label+'">'+values.map((name,i)=>
    '<option '+(i===index?'selected':'')+'>'+name+'</option>').join('')+'</select>';
}
function services(move){
  const first=groups.slice(0,group).reduce((n,g)=>n+catalog[g].length,0);
  display('<h2 tabindex="-1">Выберите услугу</h2>'+select('Категория',groups,group)+
    '<div class="list">'+catalog[groups[group]].map(([name,sum],i)=>{
      const n=first+i;
      return '<button class="service"><i style="background-position:'+((n%4)*100/3)+'% '+(Math.floor(n/4)*100/7)+'%"></i><span>'+name+'<b>'+price(sum)+'</b></span></button>';
    }).join('')+'</div>',move);
  view.querySelector('select').onchange=e=>{group=e.target.selectedIndex;services(false);view.querySelector('select').focus()};
  view.querySelectorAll('.service').forEach((b,i)=>b.onclick=()=>{
    service=catalog[groups[group]][i];day=0;schedule();
  });
}
function selection(date=false){
  return '<div class="selection">'+service[0]+'<b>'+price(service[1])+'</b>'+(date?'<b>'+days[day]+' в '+time+'</b>':'')+'</div>';
}
function schedule(){
  display('<button class="back">← Услуги</button><h2 tabindex="-1">Дата и время</h2>'+selection()+
    select('Дата визита',days,day)+'<p>Свободное время</p><div class="times"></div>');
  view.querySelector('.back').onclick=()=>services(true);
  const draw=()=>{
    const row=view.querySelector('.times');
    row.replaceChildren();
    for(const slot of slots[day%slots.length]){
      const btn=document.createElement('button');btn.textContent=slot;
      btn.onclick=()=>{time=slot;review()};row.append(btn);
    }
  };
  view.querySelector('select').onchange=e=>{day=e.target.selectedIndex;draw()};
  draw();
}
function review(){
  display('<button class="back">← Дата и время</button><h2 tabindex="-1">Проверьте запись</h2>'+selection(true)+
    '<p>В приложении клиент оставляет номер телефона для связи. Здесь он не нужен.</p><button class="action">Подтвердить в демо</button>');
  view.querySelector('.back').onclick=schedule;
  view.querySelector('.action').onclick=()=>{
    display('<h2 tabindex="-1">Демо-запись готова</h2>'+selection(true)+
      '<p>Мастер увидит новую запись в расписании, а клиент получит подтверждение и напоминание от бота.</p><button class="action">Попробовать ещё раз</button>');
    view.querySelector('.action').onclick=()=>{group=0;services(true)};
  };
}
services(false);

