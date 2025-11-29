import { MODES, expandSlots } from './config.js';
import { Wheel } from './wheel.js';
import { rgsInit, play, endRound, betEvent, balance as apiBalance, getEnv } from './api.js';


const canvas = document.getElementById('wheel');
const wheel = new Wheel(canvas);
// ==== SOUND CONFIG ====
const SOUND_CONFIG = {
  ambient: {
    src: './assets/sound/amb_fon.ogg', // амбиент
    volume: 0.2,
    loop: true,
  },
  ambient2: {
    src: './assets/sound/back_fon.ogg', // второй слой фона
    volume: 0.1,
    loop: true,
  },
  spin: {
    src: './assets/sound/while_sound.ogg', // звук вращения
    volume: 0.9,
    loop: true,
  },
  win: {
    src: './assets/sound/win_jingle.mp3', // джингл выигрыша
    volume: 1.0,
    loop: false,
  },
    click: {
    src: './assets/sound/click.mp3', // щелчок по кнопкам
    volume: 0.4,
    loop: false,
  },
};

function createSound({ src, volume, loop }) {
  const a = new Audio(src);
  a.volume = volume;
  a.loop = !!loop;
  a.preload = 'auto';
  return a;
}

const SFX = {};
for (const [key, cfg] of Object.entries(SOUND_CONFIG)) {
  SFX[key] = createSound(cfg);
}

let ambientStarted = false;
let isMuted = false;

function applyMuteState() {
  // применяем mute ко всем звукам
  Object.values(SFX).forEach((a) => {
    if (!a) return;
    a.muted = isMuted;
  });
}

function ensureAmbientStarted() {
  if (ambientStarted) return;
  ambientStarted = true;
  // амбиент 1
  if (SFX.ambient) {
    SFX.ambient.play().catch(() => {
      // если браузер не дал стартануть — позволим попробовать ещё раз позже
      ambientStarted = false;
    });
  }
  // амбиент 2 параллельно
  if (SFX.ambient2) {
    SFX.ambient2.play().catch(() => {});
  }

  // сразу применяем mute к только что запущенным потокам
  applyMuteState();
}


function playSpinSound() {
  if (!SFX.spin) return;
  try {
    SFX.spin.currentTime = 0;
    SFX.spin.play().catch(() => {});
  } catch {}
}

function stopSpinSound() {
  if (!SFX.spin) return;
  try {
    SFX.spin.pause();
    SFX.spin.currentTime = 0;
  } catch {}
}

function playWinSound() {
  if (!SFX.win) return;
  try {
    SFX.win.currentTime = 0;
    SFX.win.play().catch(() => {});
  } catch {}
}
function playClickSound() {
  if (!SFX.click) return;
  try {
    SFX.click.currentTime = 0;
    SFX.click.play().catch(() => {});
  } catch {}
}

// Настройки текста по режимам (можно крутить под себя)
const TEXT_STYLES = {
  SAFE: {
    fontSize: 80,   // поменьше, если меньше сегментов
    radiusOffset: 100,
    angleOffsetDeg: 0,
  },
  STANDARD: {
    fontSize: 50,
    radiusOffset: 90,
    angleOffsetDeg: 0,
  },
  HIGH: {
    fontSize: 40,
    radiusOffset: 86,
    angleOffsetDeg: 0,
  },
  LUCK: {
    fontSize: 55,   // можно сделать крупнее, там всего 4 сектора
    radiusOffset: 110,
    angleOffsetDeg: 0,
  },
};


const lblBalance = document.getElementById('balance');
const lblLastWin = document.getElementById('lastwin');
let balanceAmount = 0; // последняя известная цифра баланса в «копейках»
const btnSpin = document.getElementById('btn-spin');
const btnAuto = document.getElementById('btn-autoplay');
const btnSound = document.getElementById('btn-sound');
const btnRules = document.getElementById('btn-rules');
const dlgRules = document.getElementById('rules');
const btnCloseRules = document.getElementById('close-rules');
const betDec = document.getElementById('bet-dec');
const betInc = document.getElementById('bet-inc');
const betLabel = document.getElementById('bet-label');
const limitsEl = document.getElementById('limits');
const toastEl = document.getElementById('toast');
const rulesRtp = document.getElementById('rules-rtp');
const rulesMax = document.getElementById('rules-maxwin');
const historyListEl = document.getElementById('history-list')
// центр колеса — всплывающая сумма выигрыша
const winPopupEl = document.getElementById('win-popup');

// конфиг анимации суммы выигрыша
const WIN_POPUP_CONFIG = {
  enabled: true,       // общий выключатель; если захочешь убрать фичу — ставишь false
  durationMs: 900,     // длительность анимации (должно совпадать с CSS, либо переопределится через CSS-переменную)
  minWinToShow: 1,     // минимальный win в "копейках", при котором показываем popup (>0 всё равно, но можно поднять порог)
};
function showWinPopup(amountInt) {
  if (!WIN_POPUP_CONFIG.enabled) return;
  if (!winPopupEl) return;
  if (!Number.isFinite(amountInt) || amountInt <= 0) return;

  // текст выигрыша, тот же формат что и в Win-panel
  winPopupEl.textContent = fmtMoneyInt(amountInt);

  // пробрасываем длительность в CSS (если хочешь всё настраивать из JS)
  winPopupEl.style.setProperty('--win-popup-duration', `${WIN_POPUP_CONFIG.durationMs}ms`);

  // сбрасываем прошлую анимацию (на случай авто-спина с несколькими выигрышами подряд)
  winPopupEl.classList.remove('show');
  // форсим reflow, чтобы браузер реально пересчитал анимацию
  // eslint-disable-next-line no-unused-expressions
  void winPopupEl.offsetWidth;
  // запускаем новую анимацию
  winPopupEl.classList.add('show');
}
// ==== ИСТОРИЯ СПИНОВ (последние 10) ====
const MAX_HISTORY_ITEMS = 10;
const spinHistory = [];

function renderHistory() {
  if (!historyListEl) return;

  historyListEl.innerHTML = '';

  if (!spinHistory.length) {
    const li = document.createElement('li');
    li.className = 'history-empty';
    li.textContent = '—';
    historyListEl.appendChild(li);
    return;
  }

  for (const item of spinHistory) {
    const li = document.createElement('li');
    if (item.win > 0) li.classList.add('win-positive');

    const multEl = document.createElement('span');
    multEl.className = 'history-mult';
    multEl.textContent = `${item.mult}x`;

    const winEl = document.createElement('span');
    winEl.className = 'history-win';
    winEl.textContent = item.win > 0 ? fmtMoneyInt(item.win) : '—';

    li.appendChild(multEl);
    li.appendChild(winEl);
    historyListEl.appendChild(li);
  }
}

function addHistoryEntry({ mult, win, bet }) {
  const m = Number.isFinite(mult) ? mult : 0;
  const w = Number.isFinite(win) ? win : 0;
  const b = Number.isFinite(bet) ? bet : 0; // на будущее, если пригодится

  spinHistory.unshift({ mult: m, win: w, bet: b });
  if (spinHistory.length > MAX_HISTORY_ITEMS) {
    spinHistory.length = MAX_HISTORY_ITEMS;
  }
  renderHistory();
}

// стартовое состояние — пустая история
renderHistory();


// BET MENU dialog
const dlgBet = document.getElementById('bet-dialog');
const betMenuGrid = dlgBet ? dlgBet.querySelector('#bet-menu-grid') : null;
const betCurrentLabel = document.getElementById('bet-current');
const betMenuDec = document.getElementById('bet-menu-dec');
const betMenuInc = document.getElementById('bet-menu-inc');
const betMenuConfirm = document.getElementById('bet-confirm');
const betMenuClose = document.getElementById('bet-menu-close');

// AUTOPLAY dialog
const dlgAutoplay      = document.getElementById('autoplay-dialog');
const btnAutoplayClose = document.getElementById('autoplay-close');
const btnAutoplayStart = document.getElementById('autoplay-start');
const autoplayOptionButtons = dlgAutoplay
  ? Array.from(dlgAutoplay.querySelectorAll('.autoplay-option'))
  : [];

let selectedAutoplaySpins = null;

// если диалог есть в разметке – навешиваем обработчики
if (dlgAutoplay) {
  const selectAutoplayOption = (btn) => {
    autoplayOptionButtons.forEach(b =>
      b.classList.toggle('selected', b === btn)
    );
    const v = btn.dataset.autospins;
    // null → бесконечный автоспин
    selectedAutoplaySpins = (v === 'infinite') ? null : Number(v) || null;
  };

  // дефолт — 100 спинов, если есть такая кнопка, иначе первая
  const defaultBtn =
    autoplayOptionButtons.find(b => b.dataset.autospins === '100') ||
    autoplayOptionButtons[0];

  if (defaultBtn) selectAutoplayOption(defaultBtn);

  autoplayOptionButtons.forEach(btn => {
    btn.addEventListener('click', () => selectAutoplayOption(btn));
  });

  if (btnAutoplayStart) {
    btnAutoplayStart.addEventListener('click', () => {
      // selectedAutoplaySpins === null → бесконечный режим
      startAutoplay(selectedAutoplaySpins);
      dlgAutoplay.close();
    });
  }

  if (btnAutoplayClose) {
    btnAutoplayClose.addEventListener('click', () => dlgAutoplay.close());
  }

  // ESC / клик вне модалки
  dlgAutoplay.addEventListener('cancel', (ev) => {
    ev.preventDefault();
    dlgAutoplay.close();
  });
    // клик по фону (вне карточки) закрывает диалог
  dlgAutoplay.addEventListener('click', (ev) => {
    const content = dlgAutoplay.querySelector('.autoplay-modal');
    if (!content) return;
    // если кликнули не по содержимому модалки — закрываем
    if (!content.contains(ev.target)) {
      dlgAutoplay.close();
    }
  });
}



// станет:
let modeKey = 'SAFE';
let modesConfigFromRgs = {};
rebuildWheelSlots(); // на старте будет fallback (до auth), это ок

function rebuildWheelSlots() {
  // 0) применяем настройки текста под текущий режим
  const style = TEXT_STYLES[modeKey];
  if (style) {
    wheel.setTextStyle(style);
  }

  // 1) сначала пробуем использовать layout с бэка
  const modeCfg = modesConfigFromRgs[modeKey];
  if (modeCfg && Array.isArray(modeCfg.wheel) && modeCfg.wheel.length) {
    const slots = modeCfg.wheel.map(mult => ({
      mult,
      label: `${mult}x`,
    }));
    wheel.setSlots(slots);
    return;
  }

  // 2) fallback — старый локальный config.js, если вдруг бэк ничего не прислал
  if (MODES[modeKey] && typeof expandSlots === 'function') {
    const slots = expandSlots(MODES[modeKey]);
    wheel.setSlots(slots);
    return;
  }

  // 3) совсем аварийный fallback
  wheel.setSlots([{ mult: 0, label: '0x' }]);
}

// env
const { lang, device } = getEnv();

// money helpers
let currency = 'USD';
const denom = 1_000_000; // 1e-6 units
let nf;

function rebuildNumberFormat() {
  try {
    nf = new Intl.NumberFormat(lang, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch (e) {
    // fallback для неизвестных валют (XGC, XSC и т.п.)
    nf = new Intl.NumberFormat(lang, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
}

// первичная инициализация
rebuildNumberFormat();

function fmtMoneyInt(xInt) {
  const base = nf.format(xInt / denom);
  if (currency === 'XGC') return `${base} GC`; // Gold
  if (currency === 'XSC') return `${base} SC`; // Stake Cash
  return base;
}

// toasts
function showToast(msg, kind='error', ms=1600){
  toastEl.textContent = msg;
  toastEl.className = ''; // reset
  toastEl.classList.add('show', kind);
  setTimeout(()=> toastEl.classList.remove('show'), ms);
}

// bet limits/config
let config = {
  minBet: 100000, maxBet: 1000000000, stepBet: 10000,
  betLevels: [100000,200000,400000,600000,800000,1000000],
};
let jurisdiction = {
  socialCasino: false,
  disabledFullscreen: false,
  disabledTurbo: false,
};
let betLevels = [...config.betLevels];
let betIndex = Math.max(0, betLevels.indexOf(1_000_000));
let betMenuTempIndex = betIndex;

function clampBetIndex(i){ return Math.max(0, Math.min(betLevels.length-1, i)); }
function updateBetLabel(){ betLabel.textContent = fmtMoneyInt(betLevels[betIndex]); }
function updateLimitsLabel(){
  const min = fmtMoneyInt(config.minBet), max = fmtMoneyInt(config.maxBet);
  const step = fmtMoneyInt(config.stepBet);
  limitsEl.textContent = `Limits: min ${min}, max ${max}, step ${step}`;
}
function enforceBetWithinLimits(){
  const hasRange =
    Number.isFinite(config.minBet) &&
    Number.isFinite(config.maxBet) &&
    Number.isFinite(config.stepBet) &&
    config.maxBet > config.minBet &&
    config.stepBet > 0;

  // helper: округление до шага
  const snap = (v) => Math.round(v / config.stepBet) * config.stepBet;

  // строим «умную» лестницу, кратную step, не длиннее ~70 пунктов
  const buildSmartLevels = (minI, maxI, stepI) => {
    const levels = [];
    const span = maxI - minI;

    // если можно — берём ровно min..max c шагом (не более 120 пунктов)
    if (span / stepI <= 120) {
      for (let v = minI; v <= maxI; v += stepI) levels.push(v);
      return levels;
    }

    // иначе делаем куски «ступенями», всё кратно step:
    // 0.1..1 — мелкий шаг; 1..10 — крупнее; 10..100 — ещё крупнее; 100..1000 — самый крупный
    // Шаги как множители базового шага (stepI):
    const addRange = (from, to, mult) => {
      let v = snap(from);
      const inc = stepI * mult;
      // защита от слишком длинных циклов
      let guard = 0;
      while (v <= to && guard++ < 5000) {
        if (levels.length === 0 || levels[levels.length - 1] !== v) levels.push(v);
        v += inc;
      }
    };

    const min = minI, max = maxI;
    const one  = Math.max(min, snap(1 * denom));
    const ten  = Math.max(one, snap(10 * denom));
    const hun  = Math.max(ten, snap(100 * denom));

    // Блоки можно подстроить под свою экономику: множители 1x, 10x, 50x, 100x шага
    addRange(min,  Math.min(one, max), 1);     // от min до 1 — базовый шаг
    addRange(one,  Math.min(ten, max), 10);    // 1..10 — шаг в 10 раз крупнее
    addRange(ten,  Math.min(hun, max), 50);    // 10..100 — шаг ×50
    addRange(hun,  max,               100);    // 100..max — шаг ×100

    // страховка: ограничим итог до ~70 значений равномерным подсэмплом
    const cap = 70;
    if (levels.length > cap) {
      const sampled = [];
      for (let i = 0; i < cap; i++) {
        const idx = Math.round((i / (cap - 1)) * (levels.length - 1));
        sampled.push(levels[idx]);
      }
      return sampled;
    }
    return levels;
  };

 if (Array.isArray(config.betLevels) && config.betLevels.length) {
    betLevels = config.betLevels.slice().sort((a, b) => a - b);
  }
  // 2) Иначе, если есть min/max/step – строим «умную» лестницу
  else if (hasRange) {
    const minI  = config.minBet;
    const maxI  = config.maxBet;
    const stepI = config.stepBet;
    betLevels = buildSmartLevels(minI, maxI, stepI);
  }
  // 3) Fallback – хотя бы minBet
  else {
    betLevels = [config.minBet || 100000];
  }

  betIndex = clampBetIndex(betIndex);
  betMenuTempIndex = betIndex;   // 👈 синхронизируем временный индекс
  updateBetLabel();
  updateLimitsLabel();
}
function refreshBetMenuVisuals() {
  if (!betLevels.length) return;
  const safeIndex = clampBetIndex(betMenuTempIndex);
  betMenuTempIndex = safeIndex;

  if (betCurrentLabel) {
    betCurrentLabel.textContent = fmtMoneyInt(betLevels[safeIndex]);
  }

  if (betMenuGrid) {
    const buttons = betMenuGrid.querySelectorAll('.bet-option');
    buttons.forEach((btn, idx) => {
      btn.classList.toggle('selected', idx === safeIndex);
    });
  }
}

function renderBetMenu() {
  if (!dlgBet || !betMenuGrid) return;
  if (!betLevels.length) return;

  betMenuGrid.innerHTML = '';

  betLevels.forEach((v, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bet-option';
    btn.textContent = fmtMoneyInt(v);
    if (idx === betMenuTempIndex) btn.classList.add('selected');
    btn.addEventListener('click', () => {
      betMenuTempIndex = idx;
      refreshBetMenuVisuals();
    });
    betMenuGrid.appendChild(btn);
  });

  refreshBetMenuVisuals();
}

function openBetMenu() {
  if (!dlgBet) return;
  // стартуем с текущей ставки
  betMenuTempIndex = clampBetIndex(betIndex);
  renderBetMenu();
  dlgBet.showModal();
}

function applyJurisdictionFlags() {
  const body = document.body;
  if (!body || !jurisdiction) return;

  if (jurisdiction.socialCasino) {
    body.classList.add('is-social');
  }
  if (jurisdiction.disabledFullscreen) {
    body.classList.add('no-fullscreen');
  }
  if (jurisdiction.disabledTurbo) {
    body.classList.add('no-turbo');
  }
}
if (dlgBet) {
  if (betMenuDec) {
    betMenuDec.addEventListener('click', () => {
      betMenuTempIndex = clampBetIndex(betMenuTempIndex - 1);
      refreshBetMenuVisuals();
    });
  }
  if (betMenuInc) {
    betMenuInc.addEventListener('click', () => {
      betMenuTempIndex = clampBetIndex(betMenuTempIndex + 1);
      refreshBetMenuVisuals();
    });
  }
  if (betMenuConfirm) {
    betMenuConfirm.addEventListener('click', () => {
      betIndex = clampBetIndex(betMenuTempIndex);
      updateBetLabel();
      dlgBet.close();
    });
  }
  if (betMenuClose) {
    betMenuClose.addEventListener('click', () => dlgBet.close());
  }

  dlgBet.addEventListener('cancel', (ev) => {
    ev.preventDefault();
    dlgBet.close();
  });
    // клик по фону (вне карточки) закрывает диалог ставок
  dlgBet.addEventListener('click', (ev) => {
    const content = dlgBet.querySelector('.bet-modal');
    if (!content) return;
    if (!content.contains(ev.target)) {
      dlgBet.close();
    }
  });
}


// UI wiring
document.querySelectorAll('.mode').forEach(btn => {
  btn.addEventListener('click', () => {
     // 🔹 при смене режима гасим старый выигрыш и пульсацию
    if (typeof wheel.stopPulse === 'function') {
      wheel.stopPulse();
    }
    document.querySelectorAll('.mode').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const nextMode = btn.dataset.mode || 'STANDARD';
    // проверяем хотя бы по имени, чтобы не уйти в неизвестный режим
    modeKey = MODES[nextMode] ? nextMode : 'STANDARD';

    rebuildWheelSlots();
  });
});


betDec.onclick = ()=>{ betIndex = clampBetIndex(betIndex-1); updateBetLabel(); };
betInc.onclick = ()=>{ betIndex = clampBetIndex(betIndex+1); updateBetLabel(); };
if (betLabel) {
  betLabel.addEventListener('click', () => {
    if (sessionDead) return;
    openBetMenu();
  });
}

function updateSoundButtonLabel() {
  if (!btnSound) return;
  btnSound.classList.toggle('muted', isMuted);
  btnSound.setAttribute('aria-pressed', String(isMuted));
  btnSound.textContent = isMuted ? '🔇' : '🔊';
}

if (btnSound) {
  // начальное состояние
  updateSoundButtonLabel();
  btnSound.addEventListener('click', () => {
    isMuted = !isMuted;
    applyMuteState();
    updateSoundButtonLabel();
  });
}

if (dlgRules) {
  btnRules.onclick = () => dlgRules.showModal();
  btnCloseRules.onclick = () => dlgRules.close();

  dlgRules.addEventListener('cancel', (ev) => {
    ev.preventDefault();
    dlgRules.close();
  });

  // клик по фону (вне карточки правил) закрывает окно
  dlgRules.addEventListener('click', (ev) => {
    const content = dlgRules.querySelector('.rules-modal');
    if (!content) return;
    if (!content.contains(ev.target)) {
      dlgRules.close();
    }
  });
}

// Щелчок по всем кнопкам, кроме SPIN
document.querySelectorAll('button').forEach((btn) => {
  if (btn.id === 'btn-spin') return; // спин — без звука
  btn.addEventListener('click', () => {
    playClickSound();
  });
});
let spinning = false,
    autoplay = false,
    autoplayRemaining = 0,
    sessionDead = false;
function updateAutoplayButtonLabel() {
  if (!btnAuto) return;
  if (!autoplay) {
    btnAuto.textContent = 'AUTO';
    btnAuto.setAttribute('aria-pressed', 'false');
    return;
  }
  // autoplay включён
  if (autoplayRemaining === null) {
    // бесконечный автоспин
    btnAuto.textContent = '∞';
  } else {
    const v = Math.max(0, autoplayRemaining);
    btnAuto.textContent = String(v); // показываем оставшиеся спины
  }
  btnAuto.setAttribute('aria-pressed', 'true');
}

function lockGameAfterSessionError() {
  sessionDead = true;
  btnSpin.disabled = true;
  betDec.disabled = true;
  betInc.disabled = true;
  btnAuto.disabled = true;
  stopAutoplay(); // на всякий случай сбросим состояние
}

function startAutoplay(spinsCount) {
  if (sessionDead) return;
  autoplay = true;
  autoplayRemaining = (spinsCount == null) ? null : Number(spinsCount);
  btnAuto.classList.add('active');
  updateAutoplayButtonLabel();   // ← вместо квадрата

  if (!spinning) {
    spin();
  }
}

function stopAutoplay() {
  autoplay = false;
  autoplayRemaining = 0;
  btnAuto.classList.remove('active');
  updateAutoplayButtonLabel();   // вернёт 'AUTO'
}


btnAuto.onclick = () => {
  if (sessionDead) return;

  if (autoplay) {
    // если автоплей уже крутится — кнопка превращается в STOP
    stopAutoplay();
  } else if (dlgAutoplay) {
    // открыть меню выбора количества спинов
    dlgAutoplay.showModal();
  }
};

btnSpin.addEventListener('click', (ev) => {
  ev.preventDefault();
  ev.stopPropagation();
  ev.stopImmediatePropagation?.();
  spin();
});
// Запуск спина по пробелу
document.addEventListener('keydown', (ev) => {
  // ev.code надёжнее, но на всякий случай проверим и key
  if (ev.code !== 'Space' && ev.key !== ' ') return;

  // если открыты диалоги (rules / autoplay / bet) — пробел игнорируем, чтобы не мешать
  if ((dlgRules && dlgRules.open) ||
      (dlgAutoplay && dlgAutoplay.open) ||
      (dlgBet && dlgBet.open)) {
    return;
  }

  if (sessionDead) return;

  // чтобы не было "скролла вниз" на пробел
  ev.preventDefault();

  // имитируем клик по кнопке SPIN (уважает disabled)
  if (btnSpin && !btnSpin.disabled) {
    btnSpin.click();
  }
});

// завершение раунда на RGS
async function finalizeRoundIfNeeded(outcome){
  // В простом случае дергаем end-round только при выигрыше
  if (!outcome || !Number.isFinite(outcome.win) || outcome.win <= 0) return null;
  try {
    const res = await endRound(); // ожидаем { balance: {amount,currency} }
       if (res && res.balance && typeof res.balance.amount === 'number') {
      balanceAmount = res.balance.amount;
      lblBalance.textContent = fmtMoneyInt(balanceAmount);
    }

    return res;
   } catch (e) {
    console.error('end-round failed', e);
    const code = e.code || '';

    if (code === 'ERR_IS' || code === 'ERR_ATE') {
      showToast('Session expired, please reload the game', 'error');
      lockGameAfterSessionError();
    } else if (code === 'ERR_MAINTENANCE') {
      showToast('Maintenance', 'warn');
      lockGameAfterSessionError();
    } else if (code === 'ERR_GEN') {
      showToast('Server error', 'error');
    } else if (code) {
      showToast(`Payout error: ${code}`, 'error');
    } else {
      showToast('Payout finalization failed', 'error');
    }

    return null;
  }
}

async function spin(){

  if (spinning) return;
   // гарантируем, что фон стартанёт после первой юзер-активности
  ensureAmbientStarted();

  // звук вращения
  playSpinSound();
  // сбросить пульсацию с прошлого спина
  wheel.stopPulse();
  spinning = true; btnSpin.disabled = true; betDec.disabled = betInc.disabled = true;
    try {
    const amount = betLevels[betIndex];

    // 👇 оптимистично списываем ставку локально
    if (typeof balanceAmount === 'number' && balanceAmount >= amount) {
      balanceAmount -= amount;
      lblBalance.textContent = fmtMoneyInt(balanceAmount);
    }

    betEvent({
      type: 'SPIN_CLICK',
      amount,
      mode: modeKey,
    }).catch(() => {});

    const res = await play(amount, modeKey);

const outcome = res.round?.outcome || { index: 0, win: 0, mult: 0 };
 // логируем результат раунда
    betEvent({
      type: 'SPIN_RESULT',
      index: outcome.index,
      mult: outcome.mult,
      win: outcome.win,
      amount,
      mode: modeKey,
    }).catch(() => {});
await wheel.spinTo(outcome.index, { duration: 1300 });
// запускаем пульсацию только при выигрыше
if (outcome.win > 0) {
  wheel.startWinPulse(outcome.index);
   playWinSound();
   showWinPopup(outcome.win); // 👈 всплывающая сумма в центре
}

lblLastWin.textContent = fmtMoneyInt(outcome.win);
// обновляем историю последних спинов
addHistoryEntry({
  mult: outcome.mult,
  win: outcome.win,
  bet: amount,
});
// сначала обновляем баланс по ответу /wallet/play
if (res && res.balance && typeof res.balance.amount === 'number') {
  balanceAmount = res.balance.amount;
  lblBalance.textContent = fmtMoneyInt(balanceAmount);
}

// если есть выигрыш – добиваем раунд через /wallet/end-round
await finalizeRoundIfNeeded(outcome);
} catch (e) {
  // мэппинг кодов ошибок из RGS
  const code = e.code || '';

  if (code === 'ERR_IPB') {
    showToast('Insufficient balance', 'warn');
    stopAutoplay(); // вырубаем автоспин, если не хватает денег
  } else if (code === 'ERR_VAL') {
    showToast('Invalid bet/params', 'error');
  } else if (code === 'ERR_IS' || code === 'ERR_ATE') {
    showToast('Session expired, please reload the game', 'error');
    lockGameAfterSessionError();
  } else if (code === 'ERR_GLE') {
    showToast('Limit exceeded', 'warn');
  } else if (code === 'ERR_LOC') {
    showToast('Restricted location', 'error');
    lockGameAfterSessionError();
  } else if (code === 'ERR_MAINTENANCE') {
    showToast('Maintenance', 'warn');
    lockGameAfterSessionError();
  } else if (code === 'ERR_GEN') {
    showToast('Server error', 'error');
  } else {
    showToast('Error occurred', 'error');
  }
} finally {
   stopSpinSound();
  spinning = false;
  // если сессию или игру залочили — не переактивируем кнопки и автоспин
  if (sessionDead) return;
  btnSpin.disabled = false;
  betDec.disabled = betInc.disabled = false;

  if (autoplay) {
    // уменьшаем счётчик, если не бесконечный режим
    if (autoplayRemaining !== null) {
      autoplayRemaining -= 1;
      if (autoplayRemaining <= 0) {
        stopAutoplay();
        return;
      }
    }
    // обновляем надпись на кнопке AUTO (остаток или ∞)
    updateAutoplayButtonLabel();
    setTimeout(spin, 350);
  }
}
}



// init
(async function init(){
  try {
    const data = await rgsInit();
    currency = data.balance?.currency || 'USD';
    rebuildNumberFormat();

balanceAmount = data.balance?.amount || 0;
lblBalance.textContent = fmtMoneyInt(balanceAmount);
    // применяем конфиг
    if (data.config){
      config = { ...config, ...data.config };
      enforceBetWithinLimits();

  // 👇 вот это ДЛЯ КОЛЕСА
  if (data.config.modes) {
    modesConfigFromRgs = data.config.modes;
    rebuildWheelSlots(); // перерисуем колесо по реальному layout
  }
      // подхватываем jurisdiction, если пришёл с RGS
      if (data.config.jurisdiction) {
        const j = data.config.jurisdiction;
        jurisdiction = {
          socialCasino: !!j.socialCasino,
          disabledFullscreen: !!j.disabledFullscreen,
          disabledTurbo: !!j.disabledTurbo,
        };
        applyJurisdictionFlags();
      }
    } else {
      updateBetLabel(); updateLimitsLabel();
    }

    // дополним Rules — если есть числа
    if (typeof config.rtp === 'number'){
      rulesRtp.textContent = `RTP: ${(config.rtp*100).toFixed(2)}%`;
    }
    if (typeof config.maxWinX === 'number' || typeof config.maxWinAbs === 'number'){
      const x = (config.maxWinX!=null) ? `${config.maxWinX}× total bet` : null;
      const abs = (config.maxWinAbs!=null) ? fmtMoneyInt(config.maxWinAbs) : null;
      rulesMax.textContent = `Max Win: ${[x,abs].filter(Boolean).join(' or ')}`;
    }

    // если бек вернёт незакрытый раунд — дорисуем
    if (data.round?.outcome){
      await wheel.spinTo(data.round.outcome.index, { duration: 300 });
      lblLastWin.textContent = fmtMoneyInt(data.round.outcome.win||0);
    }

    // device-хук (если захочешь особый UI на мобиле)
    if (device === 'mobile') document.body.classList.add('is-mobile');

    updateBetLabel();
 } catch (e) {
    const code = e.code || '';

    if (code === 'ERR_LOC') {
      showToast('Restricted location', 'error');
      lockGameAfterSessionError();
    } else if (code === 'ERR_MAINTENANCE') {
      showToast('Maintenance', 'warn');
      lockGameAfterSessionError();
    } else if (code === 'ERR_IS' || code === 'ERR_ATE') {
      showToast('Session expired, please reload the game', 'error');
      lockGameAfterSessionError();
    } else if (code === 'ERR_GEN') {
      showToast('Server error', 'error');
    } else if (code) {
      // любой другой ERR_* из RGS
      showToast(`Auth error: ${code}`, 'error');
    } else {
      // network / parse и т.д.
      showToast('Auth failed', 'error');
    }
  }
})();