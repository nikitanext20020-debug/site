import { createHash } from 'node:crypto';

const origins = new Set(['https://nikitos404.ru', 'https://www.nikitos404.ru', 'https://site-black-five-18.vercel.app']);
const owner = 'typonik@vk.com';
const from = 'Nik Studio <hello@nikitos404.ru>';
const services = new Map([
  ['dev', 'Разработка и автоматизация'],
  ['design', 'Дизайн'],
  ['montage', 'Видеомонтаж'],
  ['other', 'Другая задача']
]);

// A short, bounded guard per warm instance; not a shared quota across Vercel.
const limits = new Map();
function accept(key, count, duration) {
  const now = Date.now();
  let slot = limits.get(key);
  if (!slot || now >= slot.until) {
    if (limits.size >= 4096) {
      for (const [k,v] of limits) if (now >= v.until) limits.delete(k);
      if (limits.size >= 4096) return false;
    }
    slot = {count:0, until:now + duration};
    limits.set(key, slot);
  }
  return ++slot.count <= count;
}

function readBrief(input) {
  if (!input || input.website || input.consent !== true || !services.has(input.service)) return;
  const {email, task, budget = '', deadline = ''} = input;
  if (typeof email !== 'string' || email.length > 254 || !/^[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(email) ||
      email.split('@')[0].length > 64) return;
  if (typeof task !== 'string' || task.trim().length < 10 || task.length > 2000 ||
      /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(task)) return;
  if ([budget,deadline].some(v=>typeof v !== 'string' || v.length > 80 || /[\x00-\x1f\x7f]/.test(v))) return;
  return {service:services.get(input.service),email,task:task.trim(),budget:budget.trim(),deadline:deadline.trim()};
}

function messages({service,email,task,budget,deadline}) {
  const confirmation = 'Спасибо за заявку! Я ознакомлюсь с задачей и отвечу на эту почту. Если хотите добавить материалы, просто ответьте на это письмо.';
  return [
    {from, to:[owner], reply_to:email, subject:'Новая заявка · ' + service,
      text:[service,'Связаться: ' + email,'Бюджет: ' + (budget || 'не указан'),
        'Срок: ' + (deadline || 'не указан'),'','Задача:',task].join('\n')},
    // No visitor-controlled content in the automatic reply.
    {from, to:[email], reply_to:owner, subject:'Ваша заявка в Nik Studio',
      text:confirmation + '\n\nНикита · https://nikitos404.ru/',
      html:'<div lang="ru" style="background:#101225;color:#fffcf4;padding:32px;font:16px/1.6 Arial,sans-serif;border-radius:16px">' +
        '<b style="color:#ff9965;letter-spacing:2px">NIK STUDIO</b><h1 style="font-size:24px;margin:18px 0">Заявка принята</h1>' +
        '<p style="max-width:480px">' + confirmation + '</p><p style="margin-top:24px">Никита · <a style="color:#ffb584" href="https://nikitos404.ru/">nikitos404.ru</a></p></div>'}
  ];
}

const digest = value => createHash('sha256').update(value).digest('hex');

export default async function handler(req, res) {
  const fail = status => res.status(status).json({ok:false});
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Vary','Origin');
  const origin = req.headers.origin;
  // Browsers omit Origin on same-origin GETs. Only allow the public status check.
  const localStatus = req.method === 'GET' && origin === undefined &&
    req.headers['sec-fetch-site'] === 'same-origin' && req.headers.host === 'site-black-five-18.vercel.app';
  if (!localStatus && !origins.has(origin)) return fail(403);
  if (!localStatus) res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  const key = process.env.RESEND_API_KEY?.trim();
  const enabled = !!key && process.env.VERCEL_ENV === 'production';
  if (req.method === 'GET') return res.status(200).json({enabled});
  if (req.method !== 'POST') return fail(405);
  if (!enabled) return fail(503);
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return fail(415);
  if (Number(req.headers['content-length']) > 16384) return fail(413);
  const ip = req.headers['x-vercel-forwarded-for']?.split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  if (!accept('ip:'+ip, 5, 600000)) return fail(429);
  const brief = readBrief(req.body);
  if (!brief) return fail(400);
  if (!accept('to:'+digest(brief.email.toLowerCase()), 3, 3600000)) return fail(429);
  const body = JSON.stringify(messages(brief));
  try {
    const response = await fetch('https://api.resend.com/emails/batch', {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(12000),
      headers:{'Content-Type':'application/json', Authorization:'Bearer '+key,
        'Idempotency-Key':'nik-brief/'+digest(body)}, body
    });
    if (!response.ok) return fail(response.status === 429 ? 429 : 502);
    const {data} = await response.json();
    if (!Array.isArray(data) || data.length !== 2 || !data.every(item=>item?.id)) return fail(502);
    return res.status(200).json({ok:true});
  } catch {
    return fail(502);
  }
}
