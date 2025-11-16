// Minimal local mock RGS (Node.js).
// Usage: node mock/mock-rgs.js
// Endpoints: /wallet/authenticate, /wallet/balance, /wallet/play, /wallet/end-round
console.log('Loaded file:', __filename);
const express = require('express');
const { MODES: MATH_MODES, sampleOutcome } = require('../config-math.js');
const path = require('path');

const app = express();
app.use(express.json());

// >>> СТАТИКА из корня проекта
const STATIC_DIR = path.join(__dirname, '..');
console.log('Serving static from:', STATIC_DIR);
app.use(express.static(STATIC_DIR));
app.get('/', (_req, res) => res.sendFile(path.join(STATIC_DIR, 'index.html')));
app.get('/index.html', (_req, res) => res.sendFile(path.join(STATIC_DIR, 'index.html')));
const crypto = require('crypto');

app.use(express.json());

const store = {
  serverSeed: crypto.randomBytes(32).toString('hex'),
  serverSeedHash: '', // reveal hash for verification
  clientSeed: 'client-seed-dev',
  nonce: 0,
  balances: new Map(),
};

store.serverSeedHash = crypto.createHash('sha256').update(store.serverSeed).digest('hex');
// Короткое резюме по математике — для отдачи в config.rtp
const mathModes = Object.values(MATH_MODES || {});

// Берём RTP из STANDARD, если он есть, иначе из первого режима, иначе fallback 0.96
const DEFAULT_RTP =
  (MATH_MODES.STANDARD && MATH_MODES.STANDARD.rtpTarget) ||
  (mathModes[0] && mathModes[0].rtpTarget) ||
  0.96;
// Max Win = максимальный мультипликатор из режима LUCK
let MAX_WIN_X = 0;
if (MATH_MODES.LUCK && Array.isArray(MATH_MODES.LUCK.outcomes)) {
  MAX_WIN_X = MATH_MODES.LUCK.outcomes.reduce(
    (max, o) => (o.mult > max ? o.mult : max),
    0
  );
}
// запасной вариант, если вдруг LUCK куда-то пропадёт
if (!Number.isFinite(MAX_WIN_X) || MAX_WIN_X <= 0) {
  MAX_WIN_X = 1000; // fallback
}
const BASE_CONFIG = {
  minBet: 100000,
  maxBet: 1000000000,
  stepBet: 10000,
  defaultBetLevel: 1000000,
  betLevels: [100000,200000,400000,600000,800000,1000000],
  jurisdiction: { socialCasino: false, disabledFullscreen: false, disabledTurbo: false },

  // --- math summary ---
  rtp: DEFAULT_RTP,   // число вида 0.96
maxWinX: MAX_WIN_X // берём из режима LUCK (у тебя сейчас 1000)
};

const MODES = {
  SAFE: {
    totalSlots: 8,
    slots: [
      { mult: 0,   count: 1 },
      { mult: 1, count: 2 },
      { mult: 2,   count: 4 },
      { mult: 5,   count: 1 },
    ],
  },
  STANDARD: {
    totalSlots: 16,
    slots: [
      { mult: 0,   count: 6},
      { mult: 1, count: 3 },
      { mult: 1.5,   count: 3 },
      { mult: 2,   count: 2 },
      { mult: 5,   count: 1 },
      { mult: 10,   count: 1 },
    ],
  },
  HIGH: {
    totalSlots: 24,
    slots: [
      { mult: 0,   count: 11 },
      { mult: 0.25, count: 1 },
      { mult: 0.5, count: 2 },
      { mult: 3,   count: 3 },
      { mult: 5,   count: 2 },
      { mult: 20,  count: 2 },
      { mult: 25,  count: 2 },
      { mult: 100,  count: 1 },
    ],
  },

  // 🔹 Новый режим Luck: 0-1000-0-1000
  LUCK: {
    totalSlots: 4,
    slots: [
      { mult: 0,   count: 1 },
      { mult: 1000, count: 1 },
      { mult: 0,   count: 1 },
      { mult: 1000, count: 1 },
    ],
  },
};

function expandSlots(mode) {
  const arr = [];
  mode.slots.forEach(seg => { for (let i=0;i<seg.count;i++) arr.push(seg.mult); });
  return arr;
}

function ensureBalance(sessionID) {
  if (!store.balances.has(sessionID)) store.balances.set(sessionID, 10000000); // $10.00
  return store.balances.get(sessionID);
}

app.post('/wallet/authenticate', (req, res) => {
  const { sessionID } = req.body || {};
  const bal = ensureBalance(sessionID);
  res.json({ balance: { amount: bal, currency: 'USD' }, config: BASE_CONFIG, provablyFair: { serverSeedHash: store.serverSeedHash } });
});

app.post('/wallet/balance', (req, res) => {
  const { sessionID } = req.body || {};
  const bal = ensureBalance(sessionID);
  res.json({ balance: { amount: bal, currency: 'USD' } });
});

function pickIndexPF(serverSeed, clientSeed, nonce, slotsLen) {
  // HMAC-SHA256(serverSeed, `${clientSeed}:${nonce}`) -> number [0,1)
  const h = crypto.createHmac('sha256', serverSeed).update(`${clientSeed}:${nonce}`).digest();
  // use first 8 bytes as uint64
  const val = h.readBigUInt64BE(0);
  const frac = Number(val) / Number(2n**64n);
  return Math.floor(frac * slotsLen);
}
function drawTwoUniforms(serverSeed, clientSeed, nonce) {
  // HMAC-SHA256(serverSeed, `${clientSeed}:${nonce}`) -> 32 байта
  const h = crypto.createHmac('sha256', serverSeed)
    .update(`${clientSeed}:${nonce}`)
    .digest();

  // первые 8 байт -> u1
  const v1 = h.readBigUInt64BE(0);
  // следующие 8 байт -> u2
  const v2 = h.readBigUInt64BE(8);

  const u1 = Number(v1) / Number(2n ** 64n);
  const u2 = Number(v2) / Number(2n ** 64n);

  return { u1, u2 };
}
app.post('/wallet/play', (req, res) => {
  const { sessionID, amount, mode } = req.body || {};
  const bal = ensureBalance(sessionID);

  // basic validation
  if (amount < BASE_CONFIG.minBet ||
      amount > BASE_CONFIG.maxBet ||
      amount % BASE_CONFIG.stepBet !== 0) {
    return res.status(400).json({ error: 'ERR_VAL' });
  }
  if (bal < amount) {
    return res.status(400).json({ error: 'ERR_IPB' });
  }

  // debit
  const newBal = bal - amount;
  store.balances.set(sessionID, newBal);

  // нормализуем ключ режима
  const modeKey = (mode || 'STANDARD').toUpperCase();

  // 1) Берём математический режим из config-math.js
  const mathMode = MATH_MODES[modeKey] || MATH_MODES.STANDARD;

  // 2) Берём визуальный режим из локального MODES (карта слотов колеса)
  const visualMode = MODES[modeKey] || MODES.STANDARD;
  const slots = expandSlots(visualMode); // массив мультипликаторов по слотам

  // 3) Получаем два U[0,1) из PF
  const nonce = store.nonce++;
  const { u1, u2 } = drawTwoUniforms(
    store.serverSeed,
    store.clientSeed,
    nonce
  );

  // 4) Выбираем исход по математике (RTP/вероятности) из config-math.js
  const mathOutcome = sampleOutcome(mathMode, u1);
  const mult = mathOutcome.mult;

  // 5) Находим все индексы слотов с таким же mult на колесе
  const matchingIndices = [];
  for (let i = 0; i < slots.length; i++) {
    if (slots[i] === mult) matchingIndices.push(i);
  }

  let index;
  if (matchingIndices.length > 0) {
    // равновероятно выбираем один из подходящих слотов
    const k = Math.floor(u2 * matchingIndices.length);
    index = matchingIndices[k];
  } else {
    // fallback: если множителя нет на колесе – лог и визуальный индекс по u2
    console.warn(
      `[RGS] multiplier ${mult} not found in visual slots for mode ${modeKey}`
    );
    index = Math.floor(u2 * slots.length);
  }

  // 6) Считаем выигрыш и финальный баланс
  const win = Math.floor(amount * mult);
  const finalBal = newBal + win;
  store.balances.set(sessionID, finalBal);

  // 7) Отдаём ответ в том же формате, что и раньше
  res.json({
    balance: { amount: finalBal, currency: 'USD' },
    round: {
      outcome: { index, mult, win },
      pf: {
        serverSeedHash: store.serverSeedHash,
        clientSeed: store.clientSeed,
        nonce, // тот самый nonce, который использовали для HMAC
      },
    },
  });
});


app.post('/wallet/end-round', (req, res) => {
  const { sessionID } = req.body || {};
  const bal = ensureBalance(sessionID);
  // (в реальном RGS здесь закрывается активный раунд; у нас просто отдаем баланс)
  res.json({ balance: { amount: bal, currency: 'USD' } });
});
app.post('/bet/event', (req, res) => {
  const { sessionID, event } = req.body || {};
  // в реальном RGS тут логирование шага раунда;
  // у нас просто эхо-ответ для совместимости
  res.json({ event });
});
const port = process.env.PORT || 8787;
app.listen(port, () => console.log('Mock RGS listening on http://localhost:'+port));
