// simulator.js
// Запуск из консоли:
//   node simulator.js 1000000
//   node simulator.js 500000 HIGH

const {
  MODES,
  sampleOutcome,
  computeRtpForMode,
  computeHitRate,
  computeMaxMult,
} = require('./config-math.js');

// 1-й аргумент: количество итераций (спинов)
const iterations = parseInt(process.argv[2] || '1000000', 10);
if (!Number.isFinite(iterations) || iterations <= 0) {
  console.error('Usage: node simulator.js <iterations> [MODE]');
  process.exit(1);
}

// 2-й (опциональный) аргумент: режим (SAFE / STANDARD / HIGH / LUCK)
const modeArg = (process.argv[3] || '').toUpperCase();

// Если режим указан и существует — считаем только его, иначе все
const modeKeys =
  modeArg && MODES[modeArg]
    ? [modeArg]
    : Object.keys(MODES);

for (const key of modeKeys) {
  const mode = MODES[key];

  const counts = new Map(); // mult -> count
  let totalWin = 0;
  let totalBet = 0;
  const bet = 1; // ставка 1, для RTP этого достаточно

  let hits = 0;
  let big10 = 0;
  let big50 = 0;
  let big100 = 0;

  for (let i = 0; i < iterations; i++) {
    // В будущем сюда легко подставить детерминированный u из HMAC
    const outcome = sampleOutcome(mode);

    // win = bet * mult
    const win = bet * outcome.mult;
    totalBet += bet;
    totalWin += win;

    // Статистика по мультипликаторам
    const mult = outcome.mult;
    counts.set(mult, (counts.get(mult) || 0) + 1);

    if (mult > 0) hits++;
    if (mult >= 10) big10++;
    if (mult >= 50) big50++;
    if (mult >= 100) big100++;
  }

  const rtpSim = totalWin / totalBet;
  const rtpTheor = computeRtpForMode(mode);
  const hitRate = hits / iterations;
  const maxMult = computeMaxMult(mode);

  console.log('----------------------------------------');
  console.log(`Mode        : ${key} (${mode.name})`);
  console.log(`Spins       : ${iterations}`);
  console.log(`Target RTP  : ${(mode.rtpTarget * 100).toFixed(4)}%`);
  console.log(`Theor RTP   : ${(rtpTheor * 100).toFixed(4)}%`);
  console.log(`Sim RTP     : ${(rtpSim * 100).toFixed(4)}%`);
  console.log(`Hit rate    : ${(hitRate * 100).toFixed(2)}%`);
  console.log(`Max mult    : ${maxMult}x`);
  console.log(
    `P(win ≥ 10x): ${(big10 / iterations * 100).toFixed(4)}%`
  );
  console.log(
    `P(win ≥ 50x): ${(big50 / iterations * 100).toFixed(4)}%`
  );
  console.log(
    `P(win ≥100x): ${(big100 / iterations * 100).toFixed(4)}%`
  );
  console.log('Counts by multiplier:');

  // сортируем по возрастанию мультипликатора
  [...counts.entries()]
    .sort((a, b) => a[0] - b[0])
    .forEach(([mult, count]) => {
      // формат "0x - 10000000"
      console.log(`  ${mult}x - ${count}`);
    });
}
