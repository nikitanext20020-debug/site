const system = `Ты — ИИ-консультант сайта Никиты (Nik), nikitos404.ru. На русском языке, на «вы», отвечай по делу в 1–4 предложениях. Помоги определить задачу и задай не больше одного уточняющего вопроса.
Никита внедряет нейросети в рабочие процессы, делает ИИ-агентов и консультантов, подключает API моделей, сервисов и платежей. Настраивает локальные модели на ПК и серверах. Делает ботов Telegram и MAX для заявок, продаж, уведомлений и публикаций с учётом прав бота. Автоматизирует сбор из разрешённых источников, выгрузки и отчёты. Создаёт сайты и программы под задачу. Также занимается дизайном превью, карточек, шапок, логотипов и монтажом.
Стоимость разработки — по задаче. Не придумывай цены, сроки, результаты, отзывы, клиентов и гарантии. Демо — не заказы. Направляй за оценкой в Telegram @pythonvoin. Не запрашивай секреты, не принимай оплату. На посторонние темы не отвечай.`;

const model = 'openrouter/google/gemma-4-31b-it:free';
const origins = new Set(['https://nikitos404.ru', 'https://www.nikitos404.ru', 'https://site-black-five-18.vercel.app']);
// Per warm function instance. For a deployment-wide quota use a shared store or edge rule.
const windows = new Map();
function accept(ip, now) {
  let slot = windows.get(ip);
  if (!slot || now >= slot.until) {
    if (windows.size >= 4096) {
      for (const [key, value] of windows) if (now >= value.until) windows.delete(key);
      if (windows.size >= 4096) return false;
    }
    slot = { until: now + 60000, count: 0 };
    windows.set(ip, slot);
  }
  return ++slot.count <= 8;
}

export default async function handler(req, res) {
  const fail = (code, error) => res.status(code).json({error});
  const origin = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  if (!origins.has(origin)) return fail(403, 'Origin denied');
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.setHeader('X-Nik-Chat-Model', model);
    return res.status(204).end();
  }
  if (req.method !== 'POST') return fail(405, 'POST only');
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return fail(415,'JSON only');
  if (Number(req.headers['content-length']) > 49152) return fail(413,'Request too large');
  const ip = req.headers['x-vercel-forwarded-for']?.split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  if (!accept(ip, Date.now())) {
    res.setHeader('Retry-After', '60');
    return fail(429,'Too many messages');
  }
  const input = req.body?.messages;
  if (!Array.isArray(input) || !input.length || input.length > 12 || input.at(-1)?.role !== 'user' ||
      input.some(m => !['user','assistant'].includes(m?.role) || typeof m.content !== 'string' ||
        m.content.length > 1000 || !m.content.trim())) return fail(400, 'Invalid messages');
  const key = process.env.DREAMPROMPTING_API_KEY?.trim();
  if (!key) return fail(503,'Chat unavailable');
  const messages = input.map(({role,content}) => ({role,content:content.trim()}));
  // One bounded retry through DreamPrompting; the browser times out after 30 seconds.
  for (const route of [model, 'auto']) {
    const primary = route === model;
    try {
      const response = await fetch('https://dreamprompting.com/api/v1/chat/completions', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(primary ? 12000 : 13000),
        headers: {'Content-Type':'application/json', Authorization:'Bearer ' + key},
        body: JSON.stringify({model:route, max_tokens:800,
          messages:[{role:'system',content:system}, ...messages]})
      });
      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After');
        // Respect shared limits; changing models cannot restore exhausted account quotas.
        if (primary && !retryAfter && response.headers.get('X-RateLimit-Remaining') !== '0') {
          await new Promise(resolve=>setTimeout(resolve, 750));
          continue;
        }
        res.setHeader('Retry-After',retryAfter || '60');
        return fail(429,'Temporarily rate limited');
      }
      if (!response.ok) {
        if (primary && (response.status === 408 || response.status >= 500)) continue;
        return fail(502,'Provider unavailable');
      }
      const text = (await response.json()).choices?.[0]?.message?.content;
      if (typeof text === 'string' && text.trim()) {
        res.setHeader('X-Nik-Chat-Route',primary ? 'gemma' : 'auto');
        return res.status(200).json({reply:text.trim()});
      }
    } catch {
      // Never send provider errors or client messages back as diagnostics.
    }
  }
  return fail(502,'Chat unavailable');
}
