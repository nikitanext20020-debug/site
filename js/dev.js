const log=document.querySelector('#log');
const steps=[...document.querySelectorAll('.layers button')];
const lines=['Сайт → заявка на съёмку','API → контакты проверены','ИИ → отдел видеомонтажа','CRM → заказ №104 записан'];
const run=document.querySelector('#run');
let timer;
function stage(n){
  steps.forEach((s,i)=>s.setAttribute('aria-pressed',String(i===n)));
  log.replaceChildren(...lines.map((text,i)=>{
    const line=document.createElement('li');
    line.textContent=text;
    line.classList.toggle('on',i<=n);line.classList.toggle('current',i===n);
    return line;
  }));
  run.textContent=n===3?'↻　Ещё раз':'▶　Запустить заявку';
}
steps.forEach((s,i)=>s.onclick=()=>{clearTimeout(timer);stage(i)});
run.onclick=()=>{
  clearTimeout(timer);
  function step(i){
    stage(i);
    if(i<3){run.textContent='↻　Запустить заново';timer=setTimeout(()=>step(i+1),900)}
  }
  step(0);
};
stage(0);
