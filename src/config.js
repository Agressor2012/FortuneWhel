export const MODES = {
  SAFE: {
    name: "Safe",
    rtpApprox: 0.96875,
    segments: [
      { label: "0x", mult: 0, weight: 1 },
      { label: "0.5x", mult: 0.5, weight: 2 },
      { label: "1x", mult: 1, weight: 4 },
      { label: "5x", mult: 5, weight: 1 },
    ],
    // expanded into equal-angle slots:
    totalSlots: 8,
  },
  STANDARD: {
    name: "Standard",
    rtpApprox: 0.96875,
    segments: [
      { label: "0x", mult: 0, weight: 7 },
      { label: "0.5x", mult: 0.5, weight: 3 },
      { label: "1x", mult: 1, weight: 3 },
      { label: "2x", mult: 2, weight: 2 },
      { label: "7x", mult: 7, weight: 1 },
    ],
    totalSlots: 16,
  },
  HIGH: {
    name: "High",
    rtpApprox: 0.95,
    segments: [
      { label: "0x", mult: 0, weight: 13 },
      { label: "0.2x", mult: 0.2, weight: 1 },
      { label: "0.5x", mult: 0.5, weight: 2 },
      { label: "1x", mult: 1, weight: 3 },
      { label: "2x", mult: 2, weight: 2 },
      { label: "10x", mult: 10, weight: 2 },
    ],
    totalSlots: 24,
  },
   LUCK: {
    name: "Luck",
    // 0, 100, 0, 100 → средний мульт 50x (5000% RTP, чисто для фана/дев)
    rtpApprox: 50,
    segments: [
      { label: "0x",   mult: 0,   weight: 1 },
      { label: "100x", mult: 100, weight: 1 },
      { label: "0x",   mult: 0,   weight: 1 },
      { label: "100x", mult: 100, weight: 1 },
    ],
    totalSlots: 4,
  },
};

export function expandSlots(mode) {
  // Return an array of slots (each a segment object) matching totalSlots with weights.
  const { segments, totalSlots } = mode;
  const totalWeight = segments.reduce((s, seg) => s + seg.weight, 0);
  // Distribute slots proportional to weight (rounding); ensure sum == totalSlots.
  const slots = [];
  let assigned = 0;
  segments.forEach((seg, i) => {
    const n = i === segments.length - 1
      ? (totalSlots - assigned)
      : Math.max(1, Math.round((seg.weight / totalWeight) * totalSlots));
    assigned += n;
    for (let k = 0; k < n; k++) slots.push({ ...seg });
  });
  return slots;
}
