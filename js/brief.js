const endpoint = 'https://site-zsd.vercel.app/api/brief';

export async function setupBrief(telegram, show) {
  const status = await fetch(endpoint,{credentials:'omit',signal:AbortSignal.timeout(7000)});
  if (!status.ok || (await status.json()).enabled !== true) return;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('../css/brief.css?v=1',import.meta.url);
  await new Promise((resolve,reject)=>{
    css.onload=resolve;
    css.onerror=reject;
    document.head.append(css);
  });

  const buttons = document.createElement('div');
  buttons.className = 'brief-options';
  const open = document.createElement('button');
  open.type='button';
  open.className='btn';
  open.setAttribute('aria-haspopup','dialog');
  open.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="m3 7 9 6 9-6"/></svg>Оставить заявку';
  telegram.before(buttons);
  buttons.append(telegram,open);

  let form;
  open.onclick=()=>{
    if (!form || form.dataset.sent) form=makeForm(telegram);
    const include=form.querySelector('.brief-include');
    const chosen=[...document.querySelectorAll('#directions [aria-pressed=true] span')].map(s=>s.textContent).join(', ');
    include.hidden=!chosen || form.elements.task.value.includes(chosen);
    include.textContent='Добавить из расчёта: '+chosen;
    include.onclick=()=>{
      const field=form.elements.task;
      const next=[field.value.trim(),'Нужно: '+chosen+'.'].filter(Boolean).join('\n');
      if(next.length<=field.maxLength) {
        field.value=next;
        include.hidden=true;
      } else {
        form.querySelector('.brief-status').textContent='Для добавления услуг сократите описание задачи.';
      }
      field.focus();
    };
    show('Заявка на проект',form,'brief');
  };
}

function makeForm(telegram) {
  const form=document.createElement('form');
  form.className='brief-form ym-hide-content ym-disable-keys';
  form.method='post';
  form.innerHTML=`
    <p>Расскажите о проекте. Я отвечу по почте и предложу, с чего начать.</p>
    <label>Услуга
      <select name="service" required>
        <option value="">Выберите направление</option>
        <option value="dev">Разработка и автоматизация</option>
        <option value="design">Дизайн</option>
        <option value="montage">Видеомонтаж</option>
        <option value="other">Другая задача</option>
      </select>
    </label>
    <label>Что нужно сделать?
      <textarea name="task" required rows="3" minlength="10" maxlength="2000" placeholder="Например, нужен бот для записи клиентов в Telegram"></textarea>
    </label>
    <button class="brief-include" hidden type="button"></button>
    <div class="brief-pair">
      <label>Бюджет<input name="budget" maxlength="80" placeholder="По договорённости"></label>
      <label>Желаемый срок<input name="deadline" maxlength="80" placeholder="Необязательно"></label>
    </div>
    <label>Почта для ответа<input name="email" type="email" autocomplete="email" required maxlength="254" placeholder="you@example.com"></label>
    <label hidden aria-hidden="true">Сайт<input name="website" tabindex="-1" autocomplete="off"></label>
    <label class="brief-consent"><input type="checkbox" name="consent" required>
      <span>Согласен на обработку данных для ответа на заявку. Письма отправляются через Resend.</span>
    </label>
    <p class="brief-status" role="status" aria-live="polite"></p>
    <button class="btn primary" type="submit">Отправить заявку <span aria-hidden="true">↗</span></button>
    <a class="brief-tg">Или написать в Telegram ↗</a>`;
  form.querySelector('a').href=telegram.href;
  const fields=form.elements;
  const page=document.body.dataset.page;
  if (['dev','design','montage'].includes(page)) fields.service.value=page;
  const hints={design:'Для какого товара или канала нужен дизайн?',montage:'Что снимаете и какой ролик хотите получить?'};
  if (hints[page]) fields.task.placeholder=hints[page];
  const status=form.querySelector('.brief-status');
  const submit=form.querySelector('[type=submit]');
  form.onsubmit=async event=>{
    event.preventDefault();
    if (submit.disabled) return;
    const input=Object.fromEntries(new FormData(form));
    input.consent=fields.consent.checked;
    input.email=input.email.trim();
    input.task=input.task.trim();
    if(input.task.length<10) {
      status.textContent='Опишите задачу чуть подробнее — от 10 символов.';
      fields.task.focus();
      return;
    }
    for (const field of fields) field.disabled=true;
    status.textContent='Отправляю заявку…';
    try {
      const result=await fetch(endpoint,{
        method:'POST',credentials:'omit',signal:AbortSignal.timeout(18000),
        headers:{'Content-Type':'application/json'},body:JSON.stringify(input)
      });
      if (result.ok && (await result.json()).ok===true) {
        const done=document.createElement('div');
        done.className='brief-done';
        done.tabIndex=-1;
        done.setAttribute('role','status');
        done.innerHTML='<strong>Заявка отправлена</strong><p>Проверьте почту: туда придёт подтверждение. Если хотите приложить материалы, ответьте на это письмо.</p><button class="btn primary" type="button">Готово</button>';
        done.querySelector('button').onclick=()=>done.closest('dialog').close();
        form.replaceChildren(done);
        done.focus();
        form.dataset.sent='true';
        return;
      }
      status.textContent=result.status===429 ? 'Слишком много попыток. Попробуйте позже или напишите в Telegram.' :
        result.status===400 ? 'Проверьте почту и описание задачи.' :
        'Не удалось подтвердить отправку. Проверьте почту или напишите в Telegram.';
    } catch {
      status.textContent='Нет ответа от сервера. Проверьте почту перед повторной отправкой.';
    } finally {
      if (!form.dataset.sent) for (const field of fields) field.disabled=false;
    }
  };
  return form;
}
