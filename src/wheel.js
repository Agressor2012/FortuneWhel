

export class Wheel {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ui = ui;
    this.rotation = 0; // radians
    this.slots = [];
    this.colors = ["#1f51ff","#00c2ff","#7f5af0","#ff4d9d","#36e2a4","#ffd166","#ef476f","#06d6a0"]; // для подсветки и пульса текста
    this.highlightIndex = -1;
    this.pulseScale = 1;
      // 👇 настройки текста по умолчанию
    this.textStyle = {
      fontSize: 60,        // px
      radiusOffset: 90,    // сколько отнять от wedgeRadius
      angleOffsetDeg: 0,   // доп. поворот текста в градусах
    };
  }
 
  setSlots(slots) {
    this.slots = slots;
     // 🔹 сбрасываем индекс выигрыша и пульс при любой смене набора сегментов
  this.highlightIndex = -1;
  this.pulseScale = 1;
    this.draw();
  }
setTextStyle(style) {
    if (!style) {
      // сброс на дефолт
      this.textStyle = {
        fontSize: 60,
        radiusOffset: 90,
        angleOffsetDeg: 0,
      };
    } else {
      this.textStyle = {
        fontSize: style.fontSize ?? this.textStyle.fontSize,
        radiusOffset: style.radiusOffset ?? this.textStyle.radiusOffset,
        angleOffsetDeg: style.angleOffsetDeg ?? this.textStyle.angleOffsetDeg,
      };
    }
    // сразу перерисуем с новыми настройками
    this.draw();
  }
       draw(highlightIndex = this.highlightIndex, isSpinning = false) {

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

    // Общая геометрия (используем и для вращающейся части, и для лампочек)
    const outerRadius = radius;
    const rimWidth = 26;
    const innerRadius = outerRadius - rimWidth;
    const wedgeRadius = innerRadius - 8;

    // Фаза мигания лампочек: каждые ~200 мс меняем чёт/нечёт
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now());
    const blinkPhase = Math.floor(now / 200) % 2;

    // =========================
    // 1. ВРАЩАЮЩАЯСЯ ЧАСТЬ
    // =========================
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.rotation);

    // === внешнее свечение + золотой обод ===
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 8;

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

       // === клинья (красный / белый) + текст (могут быть с блюром) ===
    const RED = "#d73333";
    const WHITE = "#f6f6f6";

    ctx.save();
    if (isSpinning) {
      // лёгкий блюр, чтобы не било по глазам
      ctx.filter = 'blur(1px)';
    }

    // --- клинья ---
    for (let i = 0; i < n; i++) {
      const start = i * arc;
      const end = start + arc;

      const isRed = (i % 2 === 0);
      const baseColor = isRed ? RED : WHITE; // без перекраски выигрыша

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

    // === текст по кругу ===


    // === текст по кругу ===
    const fontSize = this.textStyle?.fontSize ?? 60;
    ctx.font = `bold ${fontSize}px Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const radiusOffset = this.textStyle?.radiusOffset ?? 90;
    const textRadius = wedgeRadius - radiusOffset;
    const angleOffset = ((this.textStyle?.angleOffsetDeg ?? 0) * Math.PI) / 180;

    for (let i = 0; i < n; i++) {
      const mid = i * arc + arc / 2;
      const x = Math.cos(mid) * textRadius;
      const y = Math.sin(mid) * textRadius;

      ctx.save();
      ctx.translate(x, y);

      // текст вдоль ячейки + доп. угол
      ctx.rotate(mid + angleOffset);

      const isRed = (i % 2 === 0);
      // красный сектор -> белый текст, белый сектор -> красный текст
      ctx.fillStyle = isRed ? "#ffffff" : RED;

      // пульс для выигрышного сектора
      if (
        i === highlightIndex &&
        typeof this.pulseScale === "number" &&
        this.pulseScale !== 1
      ) {
        ctx.scale(this.pulseScale, this.pulseScale);
      }

      const label = this.slots[i].label ?? String(this.slots[i].mult);
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }
    ctx.restore(); // снимаем blur для всего остального
    // === центральный узел ===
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

    ctx.restore(); // конец вращающейся части

    // =========================
    // 2. ЛАМПОЧКИ (СТАТИЧНЫЕ, МИГАЮТ)
    // =========================
    ctx.save();
    ctx.translate(cx, cy);

    const bulbsCount = n*2 ;
    const bulbsRadius = outerRadius - 13;
    const bulbSize = 15;

    for (let i = 0; i < bulbsCount; i++) {
      const a = (i / bulbsCount) * TWO_PI;
      const x = Math.cos(a) * bulbsRadius;
      const y = Math.sin(a) * bulbsRadius;
      if (Math.abs(y) < 1 && x > 0) {
       continue;
      }
      const isOn = ((i + blinkPhase) % 2) === 0;

      let bulbGrad;
      if (isOn) {
        bulbGrad = ctx.createRadialGradient(x - 1, y - 1, 1, x, y, bulbSize);
        bulbGrad.addColorStop(0, "#fffbe6");
        bulbGrad.addColorStop(0.4, "#ffe58f");
        bulbGrad.addColorStop(0.9, "#d48806");
        bulbGrad.addColorStop(1, "rgba(0,0,0,0.4)");
      } else {
        // приглушённая лампочка
        bulbGrad = ctx.createRadialGradient(x - 1, y - 1, 1, x, y, bulbSize);
        bulbGrad.addColorStop(0, "#343744");
        bulbGrad.addColorStop(0.4, "#252738");
        bulbGrad.addColorStop(0.9, "#151621");
        bulbGrad.addColorStop(1, "rgba(0,0,0,0.7)");
      }

      ctx.beginPath();
      ctx.fillStyle = bulbGrad;
      ctx.arc(x, y, bulbSize, 0, TWO_PI);
      ctx.fill();
    }

    ctx.restore();
  }




  // Animate to land on index; duration 1.2–1.5s ease-out.
  async spinTo(index, options = {}) {
  const duration = options.duration ?? 1300;   // ms
  const extraTurns = options.extraTurns ?? 4;  // полных оборота
  const n = this.slots.length; if (!n) return;

  const TWO_PI = Math.PI * 2;
  const arc = TWO_PI / n;

  // Цель: середина нужного сектора под правым маркером (3 часа)
  const sectorMidAngle = index * arc + arc / 2;
  // хотим, чтобы sectorMidAngle + rotation = 0 (ось 3 часов)
  const targetAngleCentered = -sectorMidAngle;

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

    const stillSpinning = t < 1;
    // во время анимации включаем blur на клиньях
    this.draw(undefined, stillSpinning);

    if (stillSpinning) {
      requestAnimationFrame(step);
    } else {
      this.rotation = target;   // жёстко «снэпаем» на финальный угол
      this.draw(index, false);  // финальный кадр — без blur
      resolve();
    }
  };
  requestAnimationFrame(step);
});
  }
  // Запуск пульсации текста в выигрышном секторе
  startWinPulse(index) {
    this.highlightIndex = index;
    const maxScale = 1.35;       // насколько раздуваем текст
    const speed = 2;             // количество «вдохов» в секунду
    const start = performance.now();

    const animate = (now) => {
      // если за это время начался новый спин и highlightIndex сброшен — выходим
      if (this.highlightIndex !== index) {
        this.pulseScale = 1;
        this.draw();
        return;
      }

      const t = (now - start) / 1000; // секунды
      // плавный синус от 1 до maxScale
      const sNorm = 0.5 * (1 + Math.sin(2 * Math.PI * speed * t)); // [0..1]
      this.pulseScale = 1 + (maxScale - 1) * sNorm;

      this.draw();
      requestAnimationFrame(animate);
    };

    requestAnimationFrame(animate);
  }

  // Сброс пульсации (перед новым спином)
  stopPulse() {
    this.highlightIndex = -1;
    this.pulseScale = 1;
    this.draw();
  }

}
