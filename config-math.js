const MODES = {
   SAFE: {
    name: "Safe",
    rtpTarget: 0.96, // 96.0%
    outcomes: [
      { label: "0x", mult: 0,   probability: 0.483 },  // 48.3%
      { label: "1x", mult: 1,   probability: 0.295 },  // 29.5%
      { label: "2x", mult: 2,   probability: 0.148 },  // 14.8%
      { label: "5x", mult: 5,   probability: 0.074 },  // 7.4%
    ],
      // ✅ порядок секторов на колесе
    wheelLayout: [0, 1, 2, 5, 0, 1, 2, 5],
  },

  STANDARD: {
    name: "Standard",
    rtpTarget: 0.96, // 96.0%
    outcomes: [
      { label: "0x",   mult: 0,   probability: 0.648 },  // 64.8%
      { label: "1x",   mult: 1,   probability: 0.160 },  // 16.0%
      { label: "1.5x", mult: 1.5, probability: 0.064 },  // 6.4%
      { label: "2x",   mult: 2,   probability: 0.032 },  // 3.2%
      { label: "5x",   mult: 5,   probability: 0.064 },  // 6.4%
      { label: "10x",  mult: 10,  probability: 0.032 },  // 3.2%
    ],
     wheelLayout: [
      0, 1, 0, 1.5,
      0, 2, 0, 5,
      0, 1, 0, 1.5,
      0, 2, 0, 10,
    ],
  },

HIGH: {
    name: "High",
    rtpTarget: 0.96, // ~96%, высокая волатильность и заметно чаще 100x
    outcomes: [
      { label: "0x",    mult: 0,    probability: 0.91262799 }, // ~91.26%
      { label: "0.25x", mult: 0.25, probability: 0.02184300 }, // ~2.18%
      { label: "0.5x",  mult: 0.5,  probability: 0.01310580 }, // ~1.31%
      { label: "3x",    mult: 3,    probability: 0.01310580 }, // ~1.31%
      { label: "5x",    mult: 5,    probability: 0.01747440 }, // ~1.75%
      { label: "20x",   mult: 20,   probability: 0.01048464 }, // ~1.05%
      { label: "25x",   mult: 25,   probability: 0.00698976 }, // ~0.70%
      { label: "100x",  mult: 100,  probability: 0.00436860 }, // ~0.44%
    ],
      wheelLayout: [
      0.25, 0,   3,   0,
      0.5,  0,   3,   0,
      5,    0,   0.5, 0,
      3,    0,   5,   0,
      20,   0,   25,  0,
      20,   0,   25,  100,
    ],
  },

  LUCK: {
    name: "Luck",
    rtpTarget: 0.96, // 96.0%
    outcomes: [
      // p(1000x) = 0.00096 → RTP = 1000 * 0.00096 = 0.96
      { label: "0x",    mult: 0,    probability: 0.99904 }, // 99.904%
      { label: "1000x", mult: 1000, probability: 0.00096 }, // 0.096%
    ],
       wheelLayout: [0, 1000, 0, 1000],
  },
};

// ---- Хелперы по математике ----

/**
 * Теоретический RTP для режима (из конфига).
 */
function computeRtpForMode(mode) {
  return mode.outcomes.reduce(
    (acc, o) => acc + o.mult * o.probability,
    0
  );
}

/**
 * Hit rate: вероятность получить любое положительное умножение.
 */
function computeHitRate(mode) {
  return mode.outcomes.reduce(
    (acc, o) => acc + (o.mult > 0 ? o.probability : 0),
    0
  );
}

/**
 * Максимальный мультипликатор в режиме.
 */
function computeMaxMult(mode) {
  return mode.outcomes.reduce(
    (max, o) => (o.mult > max ? o.mult : max),
    0
  );
}

/**
 * Валидация конфигурации:
 * - сумма вероятностей ≈ 1
 * - теоретический RTP близок к rtpTarget
 */
function validateModes() {
  const PROB_EPS = 1e-6;
  const RTP_WARN_DIFF = 0.005; // 0.5% абсолютного отклонения

  Object.entries(MODES).forEach(([key, mode]) => {
    const probSum = mode.outcomes.reduce(
      (acc, o) => acc + o.probability,
      0
    );
    const rtpTheor = computeRtpForMode(mode);
    const rtpDiff = Math.abs(rtpTheor - mode.rtpTarget);

    if (Math.abs(probSum - 1) > PROB_EPS) {
      console.warn(
        `[math][${key}] probability sum is ${probSum.toFixed(
          6
        )}, expected 1.0`
      );
    }

    if (rtpDiff > RTP_WARN_DIFF) {
      console.warn(
        `[math][${key}] RTP mismatch: target=${mode.rtpTarget.toFixed(
          6
        )}, theoretical=${rtpTheor.toFixed(6)}`
      );
    }
  });
}

// Можно оставить постоянным — в деве это очень полезно, в проде просто молчит.
validateModes();

/**
 * Случайный исход по режиму.
 * @param {object} mode - объект режима из MODES
 * @param {number} [u] - число из [0, 1). Если не передано, возьмём Math.random().
 *                        Сделано так, чтобы на RGS можно было подать свое u из HMAC.
 * @returns {{label: string, mult: number, probability: number}}
 */
function sampleOutcome(mode, u) {
  // Если u не передан – используем Math.random(), как было раньше
  const r = (typeof u === 'number' && u >= 0 && u < 1)
    ? u
    : Math.random();

  let acc = 0;
  for (const o of mode.outcomes) {
    acc += o.probability;
    if (r <= acc) return o;
  }
  // На случай накопленной погрешности – последний исход
  return mode.outcomes[mode.outcomes.length - 1];
}

module.exports = {
  MODES,
  sampleOutcome,
  computeRtpForMode,
  computeHitRate,
  computeMaxMult,
};
