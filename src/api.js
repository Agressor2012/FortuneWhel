// Tiny RGS adapter + URL params
function params() {
  const p = new URLSearchParams(location.search);
  return {
    sessionID: p.get('sessionID') || 'dev-session',
    rgs: p.get('rgs_url') || '',
    lang: (p.get('lang') || navigator.language || 'en').toLowerCase(),
    device: (p.get('device') || (/Mobi/i.test(navigator.userAgent) ? 'mobile' : 'desktop')).toLowerCase(),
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
    const err = new Error(`HTTP ${res.status}`);
    err.code = payload?.error || null;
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
