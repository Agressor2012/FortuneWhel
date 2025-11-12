# Neon Cash Wheel — Starter

A tiny HTML/JS starter for an instant *wheel* game with a clean neon look, 1–1.5s spin, three risk modes, and a minimal RGS adapter.

## Quick start

1. **(Optional)** Start the mock RGS in another terminal:
   ```bash
   npm init -y
   npm i express
   node mock/mock-rgs.js
   ```
   This provides `/wallet/authenticate`, `/wallet/balance`, `/wallet/play`, `/wallet/end-round` at `http://localhost:8787`.

2. **Run the game locally** (no build needed):
   - Easiest: open `index.html` in a browser.
   - Or serve the folder (recommended for fetch): `npx http-server .`

3. **Spin**. The game calls the mock RGS. To integrate with a real RGS, supply query params like:
   ```
   index.html?sessionID=...&lang=en&device=desktop&rgs_url=https://YOUR-RGS-ENDPOINT
   ```

## Files

- `index.html`, `style.css` — minimal UI (neon theme).
- `src/config.js` — risk modes & segment distributions (SAFE / STANDARD / HIGH).
- `src/wheel.js` — canvas wheel with ease-out spin.
- `src/main.js` — UI glue, calls RGS.
- `src/api.js` — tiny RGS adapter.
- `mock/mock-rgs.js` — Node mock RGS with a **provably fair** HMAC draw.

## Provably fair (demo)

The mock server implements a commit–reveal pattern:
- Server commits to `serverSeedHash = SHA256(serverSeed)` on authenticate.
- For each bet: `index = floor(U*slotsLen)` where `U` comes from `HMAC_SHA256(serverSeed, clientSeed:nonce)` → `[0,1)`.
- Response includes `serverSeedHash`, `clientSeed`, `nonce`. After rotation or at seed switch, reveal the `serverSeed` to let players verify.

> The RGS you integrate with may provide its own PF scheme — wire this UI to whatever payload it returns.

## Art checklist (US‑friendly neon)

- **Wheel**: 2048×2048 (or vector/SVG), equal angle slices, color by multiplier.
- **Pointer**: static triangle at 12 o’clock.
- **BG**: dark gradient 1920×1080 and 1080×1920.
- **Buttons**: large `SPIN`, clear modes. Keep text short: “Spin”, “Mode”, “Win”, “Total Bet”.

## Copy / rules (place in your in‑game help)

- “Instant game: 1 click = 1 spin. Win = bet × multiplier.”
- “Spins are independent. No progression or levels.”
- “A malfunction voids all pays and plays.”

## Notes

- Monetary amounts are shown in 1e-6 precision internally (e.g., $1 → `1000000`). Adjust to your wallet format if needed.
- Spin time: ~1.2–1.5s ease‑out. Keep the loop tight and readable.
- Keep the game small, fast, and clear.
