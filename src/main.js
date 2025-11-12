import { MODES, expandSlots } from './config.js';
import { Wheel } from './wheel.js';
import { rgsInit, play, balance } from './api.js';

const canvas = document.getElementById('wheel');
const wheel = new Wheel(canvas);

const lblBalance = document.getElementById('balance');
const lblLastWin = document.getElementById('lastwin');
const btnSpin = document.getElementById('btn-spin');
const btnAuto = document.getElementById('btn-autoplay');
const btnRules = document.getElementById('btn-rules');
const dlgRules = document.getElementById('rules');
const btnCloseRules = document.getElementById('close-rules');
const betDec = document.getElementById('bet-dec');
const betInc = document.getElementById('bet-inc');
const betLabel = document.getElementById('bet-label');

let modeKey = 'STANDARD';
let slots = expandSlots(MODES[modeKey]);
wheel.setSlots(slots);

let betLevels = [100000,200000,400000,600000,800000,1000000]; // in 1e-6 units
let betIndex = 5;
function fmtMoney(x) { return (x/1_000_000).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}); }
function updateBetLabel(){ betLabel.textContent = '$'+fmtMoney(betLevels[betIndex]); }

// Mode buttons
document.querySelectorAll('.mode').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    modeKey = btn.dataset.mode === 'SAFE' ? 'SAFE' : btn.dataset.mode === 'HIGH' ? 'HIGH' : 'STANDARD';
    slots = expandSlots(MODES[modeKey]);
    wheel.setSlots(slots);
  });
});

betDec.onclick = ()=>{ betIndex = Math.max(0, betIndex-1); updateBetLabel(); };
betInc.onclick = ()=>{ betIndex = Math.min(betLevels.length-1, betIndex+1); updateBetLabel(); };

btnRules.onclick = ()=> dlgRules.showModal();
btnCloseRules.onclick = ()=> dlgRules.close();

let spinning = false, autoplay = false;
btnAuto.onclick = ()=>{ autoplay = !autoplay; btnAuto.classList.toggle('active', autoplay); if (autoplay && !spinning) spin(); };

btnSpin.onclick = spin;
async function spin(){
  if (spinning) return;
  spinning = true; btnSpin.disabled = true;

  try {
    const bet = betLevels[betIndex];
    const res = await play(bet, modeKey);
    const outcome = res.round?.outcome || { index: 0, win: 0, mult: 0 };
    // animate
    await wheel.spinTo(outcome.index, { duration: 1300 });
    lblLastWin.textContent = '$' + fmtMoney(outcome.win);
    lblBalance.textContent = '$' + fmtMoney(res.balance.amount);
  } catch (e) {
    console.error(e);
    alert('Error: ' + e.message);
  } finally {
    spinning = false; btnSpin.disabled = false;
    if (autoplay) setTimeout(spin, 350);
  }
}

// Bootstrap
(async function init(){
  try {
    const data = await rgsInit();
    if (data.config?.betLevels) betLevels = data.config.betLevels;
    updateBetLabel();
    lblBalance.textContent = '$' + fmtMoney(data.balance.amount);
  } catch (e) {
    console.error(e);
    // Fallback UI
    lblBalance.textContent = '$100.00';
  }
})();
