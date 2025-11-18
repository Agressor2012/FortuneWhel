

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
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(cx, cy) - 8;

    ctx.clearRect(0, 0, width, height);

    const n = this.slots.length;
    if (!n) return;

    const TWO_PI = Math.PI * 2;
    const arc = TWO_PI / n;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.rotation);

    // === внешнее свечение ===
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 8;

    // === 1. золотой обод ===
    const outerRadius = radius;
    const rimWidth = 26;
    const innerRadius = outerRadius - rimWidth;

    const rimGrad = ctx.createRadialGradient(0, 0, innerRadius * 0.6, 0, 0, outerRadius);
    rimGrad.addColorStop(0, "#fce29c");
    rimGrad.addColorStop(0.45, "#ffd45a");
    rimGrad.addColorStop(0.7, "#f5b638");
    rimGrad.addColorStop(1, "#b1731f");

    ctx.beginPath();
    ctx.fillStyle = rimGrad;
    ctx.arc(0, 0, outerRadius, 0, TWO_PI);
    ctx.fill();

    ctx.restore(); // тень только для обода

    // === 2. внутренний тёмный круг ===
    ctx.beginPath();
    ctx.fillStyle = "#202225";
    ctx.arc(0, 0, innerRadius, 0, TWO_PI);
    ctx.fill();

    // === 3. сектора (красный / белый) ===
    const wedgeRadius = innerRadius - 8;
    const RED = "#d73333";
    const WHITE = "#f6f6f6";

    for (let i = 0; i < n; i++) {
      const start = i * arc;
      const end = start + arc;

      const isRed = (i % 2 === 0);
      let baseColor = isRed ? RED : WHITE;

      // подсветка выигрыша
      if (i === highlightIndex) {
        baseColor = "#ffffff"; // делает сектор полностью белым
      }

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, wedgeRadius, start, end);
      ctx.closePath();
      ctx.fillStyle = baseColor;
      ctx.fill();

      // разделительная линия
      ctx.strokeStyle = "rgba(0,0,0,0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(start) * wedgeRadius, Math.sin(start) * wedgeRadius);
      ctx.stroke();
    }

    // окружность по краю клиньев
    ctx.beginPath();
    ctx.arc(0, 0, wedgeRadius, 0, TWO_PI);
    ctx.strokeStyle = "rgba(0,0,0,0.65)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // === 4. лампочки по ободу ===
    const bulbsCount = n * 2;
    const bulbsRadius = outerRadius - 13;
    const bulbSize = 15;

    for (let i = 0; i < bulbsCount; i++) {
      const a = (i / bulbsCount) * TWO_PI;
      const x = Math.cos(a) * bulbsRadius;
      const y = Math.sin(a) * bulbsRadius;

      const bulbGrad = ctx.createRadialGradient(x - 1, y - 1, 1, x, y, bulbSize);
      bulbGrad.addColorStop(0, "#fffbe6");
      bulbGrad.addColorStop(0.4, "#ffe58f");
      bulbGrad.addColorStop(0.9, "#d48806");
      bulbGrad.addColorStop(1, "rgba(0,0,0,0.4)");

      ctx.beginPath();
      ctx.fillStyle = bulbGrad;
      ctx.arc(x, y, bulbSize, 0, TWO_PI);
      ctx.fill();
    }

    // === 5. текст по кругу (красно-белая схема) ===
    ctx.font = "bold 20px Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const textRadius = wedgeRadius - 26;

    for (let i = 0; i < n; i++) {
      const mid = i * arc + arc / 2;
      const x = Math.cos(mid) * textRadius;
      const y = Math.sin(mid) * textRadius;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(mid + Math.PI / 2);

      const isRed = (i % 2 === 0);

      // цвет текста:
      //  - на красных секторах — белый
      //  - на белых секторах — красный
      //  - на подсвеченном (выигрышном) — красный
      if (i === highlightIndex) {
        ctx.fillStyle = RED;
      } else {
        ctx.fillStyle = isRed ? "#ffffff" : RED;
      }

      const label = this.slots[i].label ?? String(this.slots[i].mult);
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }

    // === 6. центральный узел ===
    const hubOuter = innerRadius * 0.32;
    const hubInner = innerRadius * 0.2;

    const hubGrad = ctx.createRadialGradient(0, 0, hubInner * 0.3, 0, 0, hubOuter);
    hubGrad.addColorStop(0, "#fff7d0");
    hubGrad.addColorStop(0.5, "#ffd45a");
    hubGrad.addColorStop(1, "#b4741f");

    ctx.beginPath();
    ctx.fillStyle = hubGrad;
    ctx.arc(0, 0, hubOuter, 0, TWO_PI);
    ctx.fill();

    ctx.beginPath();
    ctx.fillStyle = "#141518";
    ctx.arc(0, 0, hubInner, 0, TWO_PI);
    ctx.fill();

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
