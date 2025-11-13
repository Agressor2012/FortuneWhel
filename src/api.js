const DEV_ENV =
  location.hostname === 'localhost' ||
  location.hostname === '127.0.0.1';
// Tiny RGS adapter + URL params
function params() {
  const p = new URLSearchParams(location.search);

  // язык нормализуем до двухбуквенного кода: "en-us" -> "en"
  const rawLang = (p.get('lang') || navigator.language || 'en').toLowerCase();
  const lang = rawLang.split(/[-_]/)[0] || 'en';

  const device = (
    p.get('device') ||
    (/Mobi/i.test(navigator.userAgent) ? 'mobile' : 'desktop')
  ).toLowerCase();

  const sessionID = p.get('sessionID');
  const rgsUrl    = p.get('rgs_url');

  // ЛОКАЛЬНЫЙ / DEV-СЦЕНАРИЙ (как у тебя было изначально):
  // нет параметров — работаем с мок-RGS на том же origin
  if (!sessionID || !rgsUrl) {
    return {
      sessionID: 'dev-session',
      rgs: '',   // относительные пути: "/wallet/..." → на http://localhost:8787
      lang,
      device,
    };
  }

  // СЦЕНАРИЙ, когда платформа реально передала параметры
  return {
    sessionID,
    // убираем хвостовые слэши, чтобы не получить "https://...//wallet/..."
    rgs: rgsUrl.replace(/\/+$/, ''),
    lang,
    device,
  };
}

const state = { sessionID: null, rgs: null, lang: 'en', device: 'desktop' };

export function getEnv(){ return { lang: state.lang, device: state.device }; }

export async function rgsInit() {
  const { sessionID, rgs, lang, device } = params();
  state.sessionID = sessionID;
  state.rgs = rgs;
  state.lang = lang;
  state.device = device;
  return authenticate();
}

async function post(path, body) {
  const url = state.rgs ? `${state.rgs}${path}` : `${path}`;
  const res = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
 if (!res.ok) {
    let payload = null;
    try { payload = await res.json(); } catch {}
    const err = new Error(payload?.error || `HTTP ${res.status}`);
    err.code = payload?.error || null;   // ERR_VAL, ERR_IPB, ERR_IS и т.д.
    err.httpStatus = res.status;         // 400, 500 и т.п.
    err.payload = payload;               // для дебага, если захочешь
    throw err;
  }
  return res.json();
}

export async function authenticate() {
  // ожидаем { balance: {amount,currency}, config: {...}, round? }
  return post('/wallet/authenticate', { sessionID: state.sessionID });
}
export async function balance() {
  const data = await post('/wallet/balance', { sessionID: state.sessionID });
  return data.balance;
}
export async function play(amount, mode) {
  return post('/wallet/play', { sessionID: state.sessionID, amount, mode });
}
export async function endRound() {
  return post('/wallet/end-round', { sessionID: state.sessionID });
}
export async function betEvent(event) {
  return post('/bet/event', { sessionID: state.sessionID, event });
}