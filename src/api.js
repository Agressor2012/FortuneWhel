// Very small RGS adapter. If rgs_url and sessionID come from URL, we use them.
// Otherwise, we fall back to a local mock (mock/mock-rgs.js).
function params() {
  const p = new URLSearchParams(location.search);
  return {
    sessionID: p.get('sessionID') || 'dev-session',
    rgs: p.get('rgs_url') || '', // if empty, use mock
  };
}

const state = { sessionID: null, rgs: null };

export async function rgsInit() {
  const { sessionID, rgs } = params();
  state.sessionID = sessionID;
  state.rgs = rgs;
  return authenticate();
}

async function post(path, body) {
  const url = state.rgs ? `${state.rgs}${path}` : `${path}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function authenticate() {
  const data = await post('/wallet/authenticate', { sessionID: state.sessionID });
  return data;
}

export async function balance() {
  const data = await post('/wallet/balance', { sessionID: state.sessionID });
  return data.balance.amount;
}

export async function play(amount, mode) {
  const data = await post('/wallet/play', { sessionID: state.sessionID, amount, mode });
  return data; // should include { balance, round: { outcome: { win, index, mult } } }
}

export async function endRound() {
  await post('/wallet/end-round', { sessionID: state.sessionID });
}
