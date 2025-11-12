import { expandSlots } from './config.js';

export class Wheel {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ui = ui;
    this.rotation = 0; // radians
    this.slots = [];
    this.colors = ["#1f51ff","#00c2ff","#7f5af0","#ff4d9d","#36e2a4","#ffd166","#ef476f","#06d6a0"];
  }

  setSlots(slots) {
    this.slots = slots;
    this.draw();
  }

  draw(highlightIndex = -1) {
    const ctx = this.ctx;
    const { width, height } = this.canvas;
    const cx = width / 2, cy = height / 2;
    const radius = Math.min(cx, cy) - 8;

    ctx.clearRect(0,0,width,height);

    const n = this.slots.length;
    if (!n) return;
    const arc = (Math.PI * 2) / n;

    // background ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.rotation);

    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      const start = i * arc, end = start + arc;
      const color = this.colors[i % this.colors.length];
      ctx.fillStyle = (i === highlightIndex) ? "#ffffff" : color;
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, end);
      ctx.closePath();
      ctx.fill();

      // label
      ctx.save();
      ctx.fillStyle = (i === highlightIndex) ? "#0b0c10" : "#fff";
      ctx.rotate(start + arc / 2);
      ctx.textAlign = "right";
      ctx.font = "bold 24px Inter, Arial";
      ctx.fillText(this.slots[i].label, radius - 16, 8);
      ctx.restore();
    }

    // hub
    ctx.beginPath();
    ctx.fillStyle = "#0b0c10";
    ctx.arc(0, 0, 64, 0, Math.PI*2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.restore();
  }

  // Animate to land on index; duration 1.2–1.5s ease-out.
  async spinTo(index, options = {}) {
  const duration = options.duration ?? 1300;   // ms
  const extraTurns = options.extraTurns ?? 4;  // полных оборота
  const n = this.slots.length; if (!n) return;

  const TWO_PI = Math.PI * 2;
  const arc = TWO_PI / n;

  // Цель: середина нужного сектора под верхним маркером (12 часов)
  const targetAngleCentered = (Math.PI * 1.5) - (index * arc + arc / 2);

  // Текущий угол в [0, 2π)
  let current = this.rotation % TWO_PI;
  if (current < 0) current += TWO_PI;

  // Берём ближайшую вперёд цель + extraTurns оборотов
  let target = targetAngleCentered;
  while (target <= current) target += TWO_PI;
  target += extraTurns * TWO_PI;

  const start = performance.now();
  const startRot = this.rotation;
  const delta = target - current;

  const easeOutCubic = t => 1 - Math.pow(1 - t, 3);

  return new Promise(resolve => {
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      this.rotation = startRot + delta * easeOutCubic(t);
      this.draw();
      if (t < 1) requestAnimationFrame(step);
      else {
        this.rotation = target;   // жёстко «снэпаем» на финальный угол
        this.draw(index);
        resolve();
      }
    };
    requestAnimationFrame(step);
  });
}
}
