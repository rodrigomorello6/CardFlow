// player global de musica com playlist fora do DOM (nao corta o som quando o Quadro re-renderiza)
import { escapeHtml } from '../utils/sanitize.js';
import { formatAudioTime } from '../utils/format.js';
import { showToast } from '../utils/viewport.js';

const audioEl = typeof Audio !== 'undefined' ? new Audio() : null;
const objectUrlCache = new Map(); // trackId -> blob: url
const collapsedPlaylists = new Set(); // ownerKeys com lista de faixas recolhida

const playerState = {
  ownerKey: null,
  tracks: [],
  trackIndex: 0,
  playing: false,
  volume: 0.85,
  muted: false,
  currentTime: 0,
  duration: 0,
};

if (audioEl) {
  audioEl.preload = 'metadata';
  audioEl.volume = playerState.volume;

  audioEl.addEventListener('timeupdate', () => {
    playerState.currentTime = audioEl.currentTime || 0;
    if (Number.isFinite(audioEl.duration)) playerState.duration = audioEl.duration;
    syncPlayerProgressInDom();
  });

  audioEl.addEventListener('loadedmetadata', () => {
    playerState.duration = Number.isFinite(audioEl.duration) ? audioEl.duration : 0;
    syncPlayerProgressInDom();
  });

  audioEl.addEventListener('play', () => {
    playerState.playing = true;
    syncVisibleAudioPlayers();
  });

  audioEl.addEventListener('pause', () => {
    playerState.playing = false;
    syncVisibleAudioPlayers();
  });

  audioEl.addEventListener('ended', () => {
    if (playerState.tracks.length > 1 && playerState.trackIndex < playerState.tracks.length - 1) {
      playTrack(playerState.ownerKey, playerState.tracks, playerState.trackIndex + 1);
    } else {
      playerState.playing = false;
      playerState.currentTime = 0;
      if (audioEl) audioEl.currentTime = 0;
      syncVisibleAudioPlayers();
    }
  });

  audioEl.addEventListener('error', () => {
    playerState.playing = false;
    syncVisibleAudioPlayers();
  });
}

function dataUrlToObjectUrl(track) {
  if (!track?.dataUrl) return '';
  if (objectUrlCache.has(track.id)) return objectUrlCache.get(track.id);
  try {
    const comma = track.dataUrl.indexOf(',');
    if (comma === -1) return track.dataUrl;
    const header = track.dataUrl.slice(0, comma);
    const mimeMatch = header.match(/^data:([^;]+)/i);
    const mime = mimeMatch ? mimeMatch[1] : 'audio/mpeg';
    const binary = atob(track.dataUrl.slice(comma + 1));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    objectUrlCache.set(track.id, url);
    return url;
  } catch {
    return track.dataUrl;
  }
}

function revokeAudioUrlsForTracks(tracks) {
  (tracks || []).forEach((t) => {
    if (t?.id && objectUrlCache.has(t.id)) {
      URL.revokeObjectURL(objectUrlCache.get(t.id));
      objectUrlCache.delete(t.id);
    }
  });
}

function stopAudioForOwner(ownerKey) {
  if (!ownerKey || !playerState.ownerKey) return;
  if (playerState.ownerKey === ownerKey || playerState.ownerKey.endsWith(`:${ownerKey}`)) {
    if (audioEl) {
      audioEl.pause();
      audioEl.removeAttribute('src');
      audioEl.load();
    }
    playerState.ownerKey = null;
    playerState.tracks = [];
    playerState.trackIndex = 0;
    playerState.playing = false;
    playerState.currentTime = 0;
    playerState.duration = 0;
    syncVisibleAudioPlayers();
  }
}

// pausa audio reproduzido dentro de um contexto especifico (ex: ao sair da pagina da Lixeira)
function stopAudioByPrefix(prefix) {
  if (!prefix || !playerState.ownerKey) return;
  if (playerState.ownerKey.startsWith(`${prefix}:`)) {
    stopAudioForOwner(playerState.ownerKey);
  }
}

// interrompe qualquer reproducao ativa e revoga todos os blobs de audio em memoria (ex: ao apagar todos os dados)
function stopAllAudio() {
  if (audioEl) {
    audioEl.pause();
    audioEl.removeAttribute('src');
    audioEl.load();
  }
  objectUrlCache.forEach((url) => URL.revokeObjectURL(url));
  objectUrlCache.clear();
  collapsedPlaylists.clear();
  playerState.ownerKey = null;
  playerState.tracks = [];
  playerState.trackIndex = 0;
  playerState.playing = false;
  playerState.currentTime = 0;
  playerState.duration = 0;
  syncVisibleAudioPlayers();
}

function playTrack(ownerKey, tracks, index = 0) {
  if (!audioEl || !Array.isArray(tracks) || !tracks.length) return;
  const safeIndex = ((index % tracks.length) + tracks.length) % tracks.length;
  const track = tracks[safeIndex];
  if (!track?.dataUrl) return;

  const sameTrack =
    playerState.ownerKey === ownerKey &&
    playerState.trackIndex === safeIndex &&
    playerState.tracks[safeIndex]?.id === track.id &&
    Boolean(audioEl.src);

  playerState.ownerKey = ownerKey;
  playerState.tracks = tracks;
  playerState.trackIndex = safeIndex;

  if (!sameTrack) {
    playerState.currentTime = 0;
    playerState.duration = 0;
    audioEl.src = dataUrlToObjectUrl(track);
    audioEl.volume = playerState.muted ? 0 : playerState.volume;
  }

  audioEl.play().catch(() => {
    showToast('Não foi possível reproduzir este formato de áudio neste navegador.');
  });
  syncVisibleAudioPlayers();
}

function togglePlayForOwner(ownerKey, tracks) {
  if (!audioEl || !tracks?.length) return;
  if (playerState.ownerKey === ownerKey && playerState.playing) {
    audioEl.pause();
    return;
  }
  const idx = playerState.ownerKey === ownerKey ? playerState.trackIndex : 0;
  playTrack(ownerKey, tracks, idx);
}

function stepTrackForOwner(ownerKey, tracks, delta) {
  if (!tracks?.length) return;
  const current = playerState.ownerKey === ownerKey ? playerState.trackIndex : 0;
  const next = (current + delta + tracks.length) % tracks.length;
  playTrack(ownerKey, tracks, next);
}

function seekAudioForOwner(ownerKey, percent) {
  if (!audioEl || playerState.ownerKey !== ownerKey) return;
  const dur = Number.isFinite(audioEl.duration) ? audioEl.duration : playerState.duration;
  if (!dur || dur <= 0) return;
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  audioEl.currentTime = (clamped / 100) * dur;
  playerState.currentTime = audioEl.currentTime;
  syncPlayerProgressInDom();
}

function setAudioVolume(vol) {
  const clamped = Math.max(0, Math.min(1, Number(vol)));
  playerState.volume = clamped;
  playerState.muted = clamped === 0;
  if (audioEl) audioEl.volume = playerState.muted ? 0 : playerState.volume;
  syncVisibleAudioPlayers();
}

function toggleAudioMute() {
  playerState.muted = !playerState.muted;
  if (!playerState.muted && playerState.volume === 0) playerState.volume = 0.7;
  if (audioEl) audioEl.volume = playerState.muted ? 0 : playerState.volume;
  syncVisibleAudioPlayers();
}

// atualiza apenas barra de progresso e relogio no DOM sem re-renderizar cards
function syncPlayerProgressInDom() {
  if (!playerState.ownerKey) return;
  const pct = playerState.duration > 0 ? Math.min(100, (playerState.currentTime / playerState.duration) * 100) : 0;
  document.querySelectorAll(`[data-audio-owner="${CSS.escape(playerState.ownerKey)}"]`).forEach((box) => {
    const range = box.querySelector('[data-audio-seek]');
    const cur = box.querySelector('[data-audio-cur]');
    const dur = box.querySelector('[data-audio-dur]');
    if (range) range.value = String(pct.toFixed(1));
    if (cur) cur.textContent = formatAudioTime(playerState.currentTime);
    if (dur) dur.textContent = formatAudioTime(playerState.duration);
  });
}

function syncVisibleAudioPlayers() {
  document.querySelectorAll('[data-audio-owner]').forEach((box) => {
    const owner = box.dataset.audioOwner;
    const isActive = playerState.ownerKey === owner;
    const isPlaying = isActive && playerState.playing;
    box.classList.toggle('is-playing', isPlaying);

    const playBtn = box.querySelector('[data-audio-action="toggle-play"]');
    if (playBtn) {
      playBtn.setAttribute('aria-label', isPlaying ? 'Pausar música' : 'Tocar música');
      playBtn.title = isPlaying ? 'Pausar' : 'Tocar';
      playBtn.innerHTML = isPlaying
        ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>'
        : '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
    }

    const activeIdx = isActive ? playerState.trackIndex : 0;
    const titleEl = box.querySelector('[data-audio-track-name]');
    const counterEl = box.querySelector('[data-audio-track-counter]');
    const rows = box.querySelectorAll('[data-audio-track-idx]');
    rows.forEach((row) => {
      const idx = Number(row.dataset.audioTrackIdx);
      const isRowCurrent = isActive ? idx === activeIdx : idx === 0;
      row.classList.toggle('is-current-track', isRowCurrent);
      row.classList.toggle('is-playing-track', isPlaying && idx === activeIdx);
    });

    if (isActive && playerState.tracks[activeIdx]) {
      if (titleEl) titleEl.textContent = playerState.tracks[activeIdx].name;
      if (counterEl) counterEl.textContent = `${activeIdx + 1}/${playerState.tracks.length}`;
    }

    const volRange = box.querySelector('[data-audio-volume]');
    const muteBtn = box.querySelector('[data-audio-action="toggle-mute"]');
    const effectiveVol = playerState.muted ? 0 : playerState.volume;
    if (volRange) volRange.value = String(Math.round(effectiveVol * 100));
    if (muteBtn) {
      muteBtn.classList.toggle('is-muted', effectiveVol === 0);
      muteBtn.innerHTML =
        effectiveVol === 0
          ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>'
          : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
    }

    if (!isActive) {
      const range = box.querySelector('[data-audio-seek]');
      const cur = box.querySelector('[data-audio-cur]');
      const dur = box.querySelector('[data-audio-dur]');
      if (range) range.value = '0';
      if (cur) cur.textContent = '00:00';
      if (dur) dur.textContent = '00:00';
    }
  });
  syncPlayerProgressInDom();
}

// monta o HTML do player completo com playlist dentro do card (protegido contra arraste/swipe)
function renderAudioPlaylistHtml(audios, ownerKey) {
  if (!Array.isArray(audios) || !audios.length) return '';
  const isActive = playerState.ownerKey === ownerKey;
  const activeIdx = isActive && playerState.trackIndex < audios.length ? playerState.trackIndex : 0;
  const isPlaying = isActive && playerState.playing;
  const currentTrack = audios[activeIdx] || audios[0];
  const pct = isActive && playerState.duration > 0 ? Math.min(100, (playerState.currentTime / playerState.duration) * 100) : 0;
  const curLabel = isActive ? formatAudioTime(playerState.currentTime) : '00:00';
  const durLabel = isActive ? formatAudioTime(playerState.duration) : '00:00';
  const effectiveVol = Math.round((playerState.muted ? 0 : playerState.volume) * 100);
  const isCollapsed = collapsedPlaylists.has(ownerKey);

  const playIcon = isPlaying
    ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>'
    : '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';

  const volIcon =
    effectiveVol === 0
      ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>'
      : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';

  const tracksHtml = audios
    .map(
      (t, idx) => `
      <button type="button" class="audio-track-row ${idx === activeIdx ? 'is-current-track' : ''} ${isPlaying && idx === activeIdx ? 'is-playing-track' : ''}" data-audio-action="pick-track" data-audio-track-idx="${idx}" title="${escapeHtml(t.name)}">
        <span class="audio-track-num">${idx + 1}</span>
        <span class="audio-track-title">${escapeHtml(t.name)}</span>
      </button>`
    )
    .join('');

  return `
    <div class="audio-playlist-box ${isPlaying ? 'is-playing' : ''}" data-audio-owner="${escapeHtml(ownerKey)}" data-stop-card="1" data-audio-control="1">
      <div class="audio-player-head">
        <span class="audio-player-now" data-audio-track-name title="${escapeHtml(currentTrack.name)}">${escapeHtml(currentTrack.name)}</span>
        <span class="audio-player-count" data-audio-track-counter>${activeIdx + 1}/${audios.length}</span>
      </div>

      <div class="audio-progress-row">
        <span class="audio-time" data-audio-cur>${curLabel}</span>
        <input type="range" class="audio-seek-range" data-audio-seek min="0" max="100" step="0.5" value="${pct.toFixed(1)}" aria-label="Progresso da música" />
        <span class="audio-time" data-audio-dur>${durLabel}</span>
      </div>

      <div class="audio-controls-row">
        <div class="audio-transport">
          <button type="button" class="audio-ctrl-btn" data-audio-action="prev" ${audios.length <= 1 ? 'disabled' : ''} title="Música anterior" aria-label="Música anterior">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="19 20 9 12 19 4 19 20"/><rect x="5" y="4" width="2.5" height="16" rx="1"/></svg>
          </button>
          <button type="button" class="audio-ctrl-btn is-play-btn" data-audio-action="toggle-play" title="${isPlaying ? 'Pausar' : 'Tocar'}" aria-label="${isPlaying ? 'Pausar música' : 'Tocar música'}">${playIcon}</button>
          <button type="button" class="audio-ctrl-btn" data-audio-action="next" ${audios.length <= 1 ? 'disabled' : ''} title="Próxima música" aria-label="Próxima música">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="5 4 15 12 5 20 5 4"/><rect x="16.5" y="4" width="2.5" height="16" rx="1"/></svg>
          </button>
        </div>

        <div class="audio-volume-wrap">
          <button type="button" class="audio-ctrl-btn ${effectiveVol === 0 ? 'is-muted' : ''}" data-audio-action="toggle-mute" title="Mutar / Volume" aria-label="Alternar mudo">${volIcon}</button>
          <input type="range" class="audio-vol-range" data-audio-volume min="0" max="100" step="2" value="${effectiveVol}" aria-label="Volume" />
        </div>

        ${
          audios.length > 1
            ? `<button type="button" class="audio-list-toggle-btn" data-audio-action="toggle-list" aria-expanded="${!isCollapsed}" title="${isCollapsed ? 'Mostrar playlist' : 'Recolher playlist'}">
                ${isCollapsed ? `Lista (${audios.length}) ▾` : 'Ocultar ▴'}
              </button>`
            : ''
        }
      </div>

      ${
        audios.length > 1
          ? `<div class="audio-track-list ${isCollapsed ? 'hidden' : ''}">${tracksHtml}</div>`
          : ''
      }
    </div>
  `;
}

// trata cliques nos controles de qualquer player de audio (Quadro, Guardados ou Leitor Mobile)
function handleAudioControlClick(e, resolveTracksByOwner) {
  const actionBtn = e.target.closest('[data-audio-action]');
  if (!actionBtn) return false;
  const box = actionBtn.closest('[data-audio-owner]');
  if (!box) return false;

  e.stopPropagation();
  const ownerKey = box.dataset.audioOwner;
  const action = actionBtn.dataset.audioAction;

  if (action === 'toggle-list') {
    if (collapsedPlaylists.has(ownerKey)) collapsedPlaylists.delete(ownerKey);
    else collapsedPlaylists.add(ownerKey);
    const listEl = box.querySelector('.audio-track-list');
    if (listEl) listEl.classList.toggle('hidden', collapsedPlaylists.has(ownerKey));
    const count = box.querySelectorAll('[data-audio-track-idx]').length;
    actionBtn.textContent = collapsedPlaylists.has(ownerKey) ? `Lista (${count}) ▾` : 'Ocultar ▴';
    actionBtn.setAttribute('aria-expanded', String(!collapsedPlaylists.has(ownerKey)));
    return true;
  }

  if (action === 'toggle-mute') {
    toggleAudioMute();
    return true;
  }

  const tracks = resolveTracksByOwner(ownerKey);
  if (!tracks?.length) return true;

  if (action === 'toggle-play') togglePlayForOwner(ownerKey, tracks);
  else if (action === 'prev') stepTrackForOwner(ownerKey, tracks, -1);
  else if (action === 'next') stepTrackForOwner(ownerKey, tracks, 1);
  else if (action === 'pick-track') playTrack(ownerKey, tracks, Number(actionBtn.dataset.audioTrackIdx));
  return true;
}

function handleAudioControlInput(e, resolveTracksByOwner) {
  const seek = e.target.closest('[data-audio-seek]');
  if (seek) {
    const box = seek.closest('[data-audio-owner]');
    if (!box) return false;
    e.stopPropagation();
    const ownerKey = box.dataset.audioOwner;
    if (playerState.ownerKey !== ownerKey) {
      const tracks = resolveTracksByOwner(ownerKey);
      if (tracks?.length) playTrack(ownerKey, tracks, 0);
    }
    seekAudioForOwner(ownerKey, seek.value);
    return true;
  }

  const vol = e.target.closest('[data-audio-volume]');
  if (vol) {
    e.stopPropagation();
    setAudioVolume(Number(vol.value) / 100);
    return true;
  }

  return false;
}

export {
  renderAudioPlaylistHtml,
  handleAudioControlClick,
  handleAudioControlInput,
  stopAudioForOwner,
  stopAudioByPrefix,
  stopAllAudio,
  revokeAudioUrlsForTracks,
  syncVisibleAudioPlayers,
};
