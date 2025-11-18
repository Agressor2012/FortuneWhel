// config.js
export const MODES = {
  SAFE:    { name: 'Safe' },
  STANDARD:{ name: 'Standard' },
  HIGH:    { name: 'High' },
  LUCK:    { name: 'Luck' },
};

// expandSlots больше не нужен — можно удалить
export function expandSlots(mode) {
  if (!mode || !Array.isArray(mode.segments)) return [];

  const { segments, totalSlots } = mode;
  const totalWeight = segments.reduce((s, seg) => s + seg.weight, 0);

  const slots = [];
  let assigned = 0;

  segments.forEach((seg, i) => {
    const n = (i === segments.length - 1)
      ? (totalSlots - assigned)
      : Math.max(1, Math.round((seg.weight / totalWeight) * totalSlots));

    assigned += n;
    for (let k = 0; k < n; k++) {
      slots.push({ ...seg });
    }
  });

  return slots;
}
