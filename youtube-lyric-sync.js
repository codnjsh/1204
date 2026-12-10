// Per-video lyric offsets. This module never reads or controls the YouTube player.
(function (root) {
  'use strict';

  const MIN_OFFSET = -3;
  const MAX_OFFSET = 3;
  const STORAGE_KEY = 'mikaraoke.youtubeLyricSync.v1';
  const offsets = Object.create(null);
  let storage = null;

  function videoKey(videoId) {
    return typeof videoId === 'string' ? videoId.trim() : '';
  }

  function normalizeOffset(seconds) {
    const value = Number(seconds);
    if (!Number.isFinite(value)) return 0;
    return Math.round(Math.max(MIN_OFFSET, Math.min(MAX_OFFSET, value)) * 10) / 10;
  }

  function persist() {
    if (!storage) return;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(offsets));
    } catch (error) {
      // Keep the in-memory values usable if browser storage is unavailable or full.
      storage = null;
    }
  }

  try {
    storage = root.localStorage;
    const saved = storage && storage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        Object.keys(parsed).forEach(function (videoId) {
          offsets[videoId] = normalizeOffset(parsed[videoId]);
        });
      }
    }
  } catch (error) {
    storage = null;
  }

  const api = {
    MIN_OFFSET: MIN_OFFSET,
    MAX_OFFSET: MAX_OFFSET,
    getOffset: function (videoId) {
      const key = videoKey(videoId);
      return key && Object.prototype.hasOwnProperty.call(offsets, key) ? offsets[key] : 0;
    },
    setOffset: function (videoId, seconds) {
      const key = videoKey(videoId);
      if (!key) return 0;
      offsets[key] = normalizeOffset(seconds);
      persist();
      return offsets[key];
    },
    reset: function (videoId) {
      const key = videoKey(videoId);
      if (!key) return 0;
      delete offsets[key];
      persist();
      return 0;
    },
    getLyricTime: function (videoId, playbackTime) {
      const time = Number(playbackTime);
      return Math.max(0, (Number.isFinite(time) ? time : 0) + api.getOffset(videoId));
    }
  };

  root.YouTubeLyricSync = Object.freeze(api);
})(typeof window !== 'undefined' ? window : globalThis);
