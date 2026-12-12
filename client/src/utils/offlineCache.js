/**
 * Simple localStorage cache scoped by userId.
 * Lets signed-in users open the PWA offline and view previously received
 * announcements and classroom messages, and clears cleanly on logout.
 */

const safeRead = (key, fallback = null) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
};

const safeWrite = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors so the app never crashes
  }
};

export const saveCachedAnnouncements = (userId, announcements = []) => {
  if (!userId) return;
  safeWrite(`pta_cache_announcements_${userId}`, {
    items: announcements,
    savedAt: Date.now(),
  });
};

export const getCachedAnnouncements = (userId) => {
  if (!userId) return { items: [], savedAt: null };
  return safeRead(`pta_cache_announcements_${userId}`, { items: [], savedAt: null });
};

export const saveCachedRooms = (userId, rooms = []) => {
  if (!userId) return;
  safeWrite(`pta_cache_rooms_${userId}`, {
    items: rooms,
    savedAt: Date.now(),
  });
};

export const getCachedRooms = (userId) => {
  if (!userId) return { items: [], savedAt: null };
  return safeRead(`pta_cache_rooms_${userId}`, { items: [], savedAt: null });
};

export const saveCachedMessages = (userId, roomId, messages = []) => {
  if (!userId || !roomId) return;
  // Keep the latest 200 messages cached so storage stays fast and lightweight
  const trimmed = Array.isArray(messages) ? messages.slice(-200) : [];
  safeWrite(`pta_cache_messages_${userId}_${roomId}`, {
    items: trimmed,
    savedAt: Date.now(),
  });
};

export const getCachedMessages = (userId, roomId) => {
  if (!userId || !roomId) return { items: [], savedAt: null };
  return safeRead(`pta_cache_messages_${userId}_${roomId}`, { items: [], savedAt: null });
};

// Removes all cached data for a user when they explicitly click Log out
export const clearUserOfflineCache = (userId) => {
  if (!userId) return;
  try {
    const prefixes = [
      `pta_cache_announcements_${userId}`,
      `pta_cache_rooms_${userId}`,
      `pta_cache_messages_${userId}_`,
    ];
    Object.keys(localStorage).forEach((key) => {
      if (prefixes.some((prefix) => key.startsWith(prefix))) {
        localStorage.removeItem(key);
      }
    });
  } catch {
    // Ignore storage errors
  }
};