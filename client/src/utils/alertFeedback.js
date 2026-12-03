/**
 * Plays a gentle, pleasant two-tone notification chime using the Web Audio API
 * (no external mp3 required, works reliably when permitted by browser).
 */
export const playNotificationChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.3);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 400);
  } catch {
    // Browser autoplay rules may block sound until user interacts with page
  }
};

/**
 * Triggers vibration on supported mobile devices/browsers.
 */
export const triggerDeviceVibration = (pattern = [180, 90, 180]) => {
  try {
    if ("vibrate" in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore on unsupported devices
  }
};

/**
 * Updates or clears the app icon badge using the Badging API where available.
 */
export const syncAppIconBadge = async (count) => {
  try {
    const safeCount = Math.max(0, Number(count) || 0);
    if (safeCount > 0 && "setAppBadge" in navigator) {
      await navigator.setAppBadge(safeCount);
    } else if (safeCount === 0 && "clearAppBadge" in navigator) {
      await navigator.clearAppBadge();
    }
  } catch {
    // Ignore if Badging API is unavailable or restricted
  }
};