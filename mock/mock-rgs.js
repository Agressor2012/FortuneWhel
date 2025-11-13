// Minimal local mock RGS (Node.js).
// Usage: node mock/mock-rgs.js
// Endpoints: /wallet/authenticate, /wallet/balance, /wallet/play, /wallet/end-round
console.log('Loaded file:', __filename);
const express = require('express');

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

const BASE_CONFIG = {
  minBet: 100000,
  maxBet: 1000000000,
  stepBet: 10000,
  defaultBetLevel: 1000000,
  betLevels: [100000,200000,400000,600000,800000,1000000],
  jurisdiction: { socialCasino: false, disabledFullscreen: false, disabledTurbo: false }
};

const MODES = {
  SAFE: {
    totalSlots: 8,
    slots: [
      { mult: 0,   count: 1 },
      { mult: 0.5, count: 2 },
      { mult: 1,   count: 4 },
      { mult: 5,   count: 1 },
    ],
  },
  STANDARD: {
    totalSlots: 16,
    slots: [
      { mult: 0,   count: 7 },
      { mult: 0.5, count: 3 },
      { mult: 1,   count: 3 },
      { mult: 2,   count: 2 },
      { mult: 7,   count: 1 },
    ],
  },
  HIGH: {
    totalSlots: 24,
    slots: [
      { mult: 0,   count: 13 },
      { mult: 0.2, count: 1 },
      { mult: 0.5, count: 2 },
      { mult: 1,   count: 3 },
      { mult: 2,   count: 2 },
      { mult: 10,  count: 2 },
    ],
  },

  // 🔹 Новый режим Luck: 0-100-0-100
  LUCK: {
    totalSlots: 4,
    slots: [
      { mult: 0,   count: 1 },
      { mult: 100, count: 1 },
      { mult: 0,   count: 1 },
      { mult: 100, count: 1 },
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

app.post('/wallet/play', (req, res) => {
  const { sessionID, amount, mode } = req.body || {};
  const bal = ensureBalance(sessionID);
  if (amount < BASE_CONFIG.minBet || amount > BASE_CONFIG.maxBet || amount % BASE_CONFIG.stepBet !== 0) {
    return res.status(400).json({ error: 'ERR_VAL' });
  }
  if (bal < amount) return res.status(400).json({ error: 'ERR_IPB' });

  // debit
  const newBal = bal - amount;
  store.balances.set(sessionID, newBal);

  const m = MODES[mode] || MODES.STANDARD;
  const slots = expandSlots(m);
  const index = pickIndexPF(store.serverSeed, store.clientSeed, store.nonce++, slots.length);
  const mult = slots[index];
  const win = Math.floor(amount * mult);

  // credit
  const finalBal = newBal + win;
  store.balances.set(sessionID, finalBal);

  res.json({
    balance: { amount: finalBal, currency: 'USD' },
    round: {
      outcome: { index, mult, win },
      pf: {
        serverSeedHash: store.serverSeedHash,
        clientSeed: store.clientSeed,
        nonce: store.nonce - 1,
      }
    }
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
