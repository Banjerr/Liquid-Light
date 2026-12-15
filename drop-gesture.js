const MAX_TAP_DURATION_MS = 260;
const MAX_TAP_MOVEMENT_PX = 14;

function shouldCreateDrop(durationMs, movementPx) {
  return Number.isFinite(durationMs)
    && Number.isFinite(movementPx)
    && durationMs >= 0
    && movementPx >= 0
    && durationMs <= MAX_TAP_DURATION_MS
    && movementPx <= MAX_TAP_MOVEMENT_PX;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { shouldCreateDrop, MAX_TAP_DURATION_MS, MAX_TAP_MOVEMENT_PX };
}
