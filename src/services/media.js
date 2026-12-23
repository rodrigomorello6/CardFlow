// YouTube (nocookie), previas ao vivo e seletor interativo de mapas (OpenFreeMap + MapLibre + Photon)
import { state, els } from '../state/store.js';
import { escapeHtml, sanitizeCoords } from '../utils/sanitize.js';
import { pushMobileLayer, popMobileLayer, showToast } from '../utils/viewport.js';

// extrai o id de 11 caracteres de qualquer link comum do youtube
function extractYouTubeId(url) {
  if (!url) return null;
  const match = String(url)
    .trim()
    .match(/(?:youtube\.com\/watch\?.*v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|music\.youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

// monta o bloco de mapa (so carrega o iframe do google maps quando o usuario clicar)
function renderMapBlockHtml(endereco, mapKey = '', compact = false, coordenadas = null) {
  if (!endereco) return '';
  const coords = sanitizeCoords(coordenadas);
  const queryValue = coords ? `${coords.lat},${coords.lng}` : endereco;
  const encoded = encodeURIComponent(queryValue);
  const embedUrl = `https://maps.google.com/maps?q=${encoded}&z=15&output=embed`;
  const openUrl = `https://www.google.com/maps/search/?api=1&query=${encoded}`;
  const isLoaded = Boolean(mapKey && state.loadedMaps.has(mapKey));

  let body = '';
  if (!compact) {
    body = isLoaded
      ? `<div class="map-frame-wrap"><iframe src="${embedUrl}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Mapa de ${escapeHtml(endereco)}" allowfullscreen></iframe></div>
         <div class="map-hide-bar"><button type="button" class="yt-stop-btn" data-map-hide="${escapeHtml(mapKey)}">Ocultar mapa</button></div>`
      : `<button type="button" class="map-load-btn" data-map-load="${escapeHtml(mapKey)}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
          <span>Mostrar mapa</span>
        </button>`;
  }

  return `
    <div class="map-block" data-stop-card="1">
      <div class="map-address-row">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
        <span class="map-address-text">${escapeHtml(endereco)}</span>
        <a class="map-open-link" href="${openUrl}" target="_blank" rel="noopener noreferrer" title="Abrir no Google Maps">Abrir ↗</a>
      </div>
      ${body}
    </div>
  `;
}

// monta o botao ou o player do youtube (so carrega o video ao clicar)
function renderYouTubeBlockHtml(youtubeUrl, playKey) {
  const videoId = extractYouTubeId(youtubeUrl);
  if (!videoId) return '';
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

  if (state.playingYouTube.has(playKey)) {
    return `
      <div class="yt-block" data-stop-card="1">
        <div class="yt-frame-wrap">
          <iframe
            src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0"
            title="Player do YouTube"
            referrerpolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen
          ></iframe>
        </div>
        <div class="yt-playing-bar">
          <a class="yt-ext-link" href="${watchUrl}" target="_blank" rel="noopener noreferrer">Abrir no YouTube ↗</a>
          <button type="button" class="yt-stop-btn" data-yt-stop="${escapeHtml(playKey)}">Fechar player</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="yt-bar" data-stop-card="1">
      <button type="button" class="yt-play-btn" data-yt-play="${escapeHtml(playKey)}">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
        <span>Ouvir no YouTube</span>
      </button>
      <a class="yt-ext-link" href="${watchUrl}" target="_blank" rel="noopener noreferrer" title="Abrir em nova aba">↗</a>
    </div>
  `;
}

function stopYouTubeByPrefix(prefix) {
  for (const key of Array.from(state.playingYouTube)) {
    if (key.startsWith(`${prefix}:`)) state.playingYouTube.delete(key);
  }
}

// trata cliques nos botoes de mapa e youtube (usado no quadro e no modal de guardados)
function handleMediaButtonClick(e, onUpdate) {
  const mapLoad = e.target.closest('[data-map-load]');
  if (mapLoad) {
    e.stopPropagation();
    state.loadedMaps.add(mapLoad.dataset.mapLoad);
    onUpdate();
    return true;
  }
  const mapHide = e.target.closest('[data-map-hide]');
  if (mapHide) {
    e.stopPropagation();
    state.loadedMaps.delete(mapHide.dataset.mapHide);
    onUpdate();
    return true;
  }
  const ytPlay = e.target.closest('[data-yt-play]');
  if (ytPlay) {
    e.stopPropagation();
    state.playingYouTube.add(ytPlay.dataset.ytPlay);
    onUpdate();
    return true;
  }
  const ytStop = e.target.closest('[data-yt-stop]');
  if (ytStop) {
    e.stopPropagation();
    state.playingYouTube.delete(ytStop.dataset.ytStop);
    onUpdate();
    return true;
  }
  return false;
}

function getMediaContextRefs(ctx) {
  if (ctx === 'edit') {
    return {
      ytInput: els.editYoutubeInput,
      ytStatus: els.editYoutubeStatus,
      ytClearBtn: els.clearEditYoutubeBtn,
      ytPreview: els.editYoutubePreview,
      titleInput: els.editTitleInput,
      artistInput: els.editBandInput,
      mapInput: els.editAddressInput,
      mapSuggestions: els.editMapSuggestions,
      mapPreview: els.editMapPreview,
      getCoords: () => state.editMapCoords,
      setCoords: (c) => {
        state.editMapCoords = sanitizeCoords(c);
      },
    };
  }
  return {
    ytInput: els.musicYoutubeInput,
    ytStatus: els.composerYoutubeStatus,
    ytClearBtn: els.clearComposerYoutubeBtn,
    ytPreview: els.composerYoutubePreview,
    titleInput: els.postTitleInput,
    artistInput: els.musicArtistInput,
    mapInput: els.mapAddressInput,
    mapSuggestions: els.composerMapSuggestions,
    mapPreview: els.composerMapPreview,
    getCoords: () => state.composerMapCoords,
    setCoords: (c) => {
      state.composerMapCoords = sanitizeCoords(c);
    },
  };
}

// limpa a previa do youtube e desmonta qualquer player ativo para nao vazar audio
function clearYouTubePreview(ctx) {
  const refs = getMediaContextRefs(ctx);
  state.ytPreviewPlaying[ctx] = false;
  refs.ytPreview.classList.add('hidden');
  refs.ytPreview.innerHTML = '';
  refs.ytStatus.classList.add('hidden');
  refs.ytStatus.textContent = '';
  refs.ytStatus.classList.remove('is-valid', 'is-invalid');
  refs.ytClearBtn.classList.toggle('hidden', !refs.ytInput.value.trim());
}

// busca titulo e canal do video via noembed (falha em silencio se estiver offline)
async function fetchYouTubeMeta(videoId) {
  if (state.ytMetaCache.has(videoId)) return state.ytMetaCache.get(videoId);
  try {
    const url = `https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.title) return null;
    const meta = { title: String(data.title).trim(), author: String(data.author_name || '').trim() };
    state.ytMetaCache.set(videoId, meta);
    return meta;
  } catch {
    return null;
  }
}

// mostra a previa do video assim que o usuario cola um link do youtube
function renderYouTubePreview(ctx) {
  const refs = getMediaContextRefs(ctx);
  const raw = refs.ytInput.value.trim();
  refs.ytClearBtn.classList.toggle('hidden', !raw);

  if (!raw) {
    clearYouTubePreview(ctx);
    return;
  }

  const videoId = extractYouTubeId(raw);
  if (!videoId) {
    state.ytPreviewPlaying[ctx] = false;
    refs.ytPreview.classList.add('hidden');
    refs.ytPreview.innerHTML = '';
    refs.ytStatus.textContent = 'Link inválido';
    refs.ytStatus.classList.remove('hidden', 'is-valid');
    refs.ytStatus.classList.add('is-invalid');
    return;
  }

  refs.ytStatus.textContent = 'Vídeo encontrado';
  refs.ytStatus.classList.remove('hidden', 'is-invalid');
  refs.ytStatus.classList.add('is-valid');

  const meta = state.ytMetaCache.get(videoId);
  const titleText = meta?.title || 'Vídeo do YouTube pronto para salvar';
  const metaText = meta?.author ? `Canal: ${meta.author}` : `youtube.com/watch?v=${videoId}`;
  const thumbUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  const isPlaying = Boolean(state.ytPreviewPlaying[ctx]);
  const canFillTitle = Boolean(meta?.title && !refs.titleInput.value.trim());

  refs.ytPreview.classList.remove('hidden');
  refs.ytPreview.innerHTML = `
    <div class="yt-preview-card" data-yt-preview-ctx="${ctx}" data-yt-preview-id="${videoId}">
      ${
        isPlaying
          ? `<div class="yt-preview-player">
               <iframe
                 src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0"
                 title="Prévia do YouTube"
                 referrerpolicy="strict-origin-when-cross-origin"
                 allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                 allowfullscreen
               ></iframe>
             </div>
             <div class="yt-preview-actions">
               <button type="button" class="yt-preview-btn" data-yt-preview-action="stop">Fechar player</button>
               ${canFillTitle ? '<button type="button" class="yt-preview-btn" data-yt-preview-action="fill-title">Usar título do vídeo</button>' : ''}
               <a class="yt-ext-link" href="https://www.youtube.com/watch?v=${videoId}" target="_blank" rel="noopener noreferrer">Abrir no YouTube ↗</a>
             </div>`
          : `<div class="yt-preview-row">
               <button type="button" class="yt-preview-thumb-btn" data-yt-preview-action="play" title="Reproduzir prévia antes de publicar">
                 <img src="${thumbUrl}" alt="Miniatura do vídeo do YouTube" loading="lazy" />
                 <span class="yt-preview-play-badge" aria-hidden="true">
                   <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                 </span>
               </button>
               <div class="yt-preview-info">
                 <div class="yt-preview-title">${escapeHtml(titleText)}</div>
                 <div class="yt-preview-meta">${escapeHtml(metaText)}</div>
                 <div class="yt-preview-actions">
                   <button type="button" class="yt-preview-btn is-play" data-yt-preview-action="play">
                     <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                     <span>Testar vídeo</span>
                   </button>
                   ${canFillTitle ? '<button type="button" class="yt-preview-btn" data-yt-preview-action="fill-title">Usar título</button>' : ''}
                 </div>
               </div>
             </div>`
      }
    </div>
  `;

  // busca o titulo oficial em segundo plano e atualiza o bloco se o usuario ainda estiver no mesmo link
  if (!meta) {
    fetchYouTubeMeta(videoId).then((loaded) => {
      if (!loaded) return;
      if (extractYouTubeId(refs.ytInput.value.trim()) === videoId) {
        renderYouTubePreview(ctx);
      }
    });
  }
}

// limpa a previa de mapa e a lista de sugestoes de endereco
function clearMapPreview(ctx) {
  const refs = getMediaContextRefs(ctx);
  clearTimeout(state.mapPreviewTimer[ctx]);
  state.mapPreviewTimer[ctx] = null;
  refs.mapSuggestions.classList.add('hidden');
  refs.mapSuggestions.innerHTML = '';
  refs.mapPreview.classList.add('hidden');
  refs.mapPreview.innerHTML = '';
}

// exibe um mini-mapa ao vivo no compositor ou na edicao para confirmar o lugar antes de salvar
function renderMapPreview(ctx) {
  const refs = getMediaContextRefs(ctx);
  const addr = refs.mapInput.value.trim();
  const coords = refs.getCoords();

  if (!addr && !coords) {
    refs.mapPreview.classList.add('hidden');
    refs.mapPreview.innerHTML = '';
    return;
  }

  const queryValue = coords ? `${coords.lat},${coords.lng}` : addr;
  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(queryValue)}&z=15&output=embed`;
  const labelText = addr || `${coords.lat}, ${coords.lng}`;
  const pinBadge = coords ? '<span class="map-preview-badge">● Ponto exato</span>' : '';

  refs.mapPreview.classList.remove('hidden');
  refs.mapPreview.innerHTML = `
    <div class="map-preview-card">
      <div class="map-preview-frame">
        <iframe src="${embedUrl}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Prévia do local no mapa"></iframe>
      </div>
      <div class="map-preview-bar">
        <span class="map-preview-label" title="${escapeHtml(labelText)}">${pinBadge}${escapeHtml(labelText)}</span>
        <button type="button" class="composer-inline-btn" data-open-map-picker="${ctx}">Ajustar no mapa</button>
      </div>
    </div>
  `;
}

// aguarda o usuario parar de digitar antes de atualizar o iframe do mini-mapa
function scheduleMapPreview(ctx) {
  clearTimeout(state.mapPreviewTimer[ctx]);
  const refs = getMediaContextRefs(ctx);
  if (!refs.mapInput.value.trim() && !refs.getCoords()) {
    refs.mapPreview.classList.add('hidden');
    refs.mapPreview.innerHTML = '';
    return;
  }
  state.mapPreviewTimer[ctx] = setTimeout(() => renderMapPreview(ctx), 550);
}

// monta um endereco curto e legivel a partir da resposta do OpenStreetMap (Nominatim)
function formatNominatimLabel(item) {
  const a = item?.address;
  if (a) {
    const road = [a.road || a.pedestrian || a.footway || a.amenity || a.leisure || a.building, a.house_number]
      .filter(Boolean)
      .join(', ');
    const area = a.suburb || a.neighbourhood || a.quarter || '';
    const city = a.city || a.town || a.village || a.municipality || '';
    const stateCode = a.state || '';
    const parts = [road, area, city, stateCode].filter(Boolean);
    if (parts.length) return parts.join(' - ').slice(0, 210);
  }
  return String(item?.display_name || '').slice(0, 210);
}

// monta um endereco legivel a partir de uma resposta do Photon (OpenStreetMap)
function formatPhotonLabel(props) {
  if (!props) return '';
  const street = [props.street || props.name, props.housenumber].filter(Boolean).join(', ');
  const area = props.district || props.locality || '';
  const city = props.city || props.county || '';
  const stateName = props.state || '';
  const country = props.country || '';
  const parts = [street, area, city, stateName].filter(Boolean);
  if (!parts.length && country) parts.push(country);
  return parts.join(' - ').slice(0, 210);
}

// pesquisa enderecos via Photon (funciona tanto em file:// quanto na Vercel sem violar politica do Nominatim)
async function searchAddressPlaces(query) {
  const q = String(query || '').trim();
  if (!q) return [];

  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = await res.json();
      const features = Array.isArray(data?.features) ? data.features : [];
      return features
        .filter((f) => Array.isArray(f?.geometry?.coordinates))
        .map((f) => ({
          label: formatPhotonLabel(f.properties) || f.properties?.name || 'Local encontrado',
          lng: Number(f.geometry.coordinates[0]),
          lat: Number(f.geometry.coordinates[1]),
        }));
    }
  } catch {
    // tenta fallback abaixo se estiver em http/https
  }

  if (window.location.protocol.startsWith('http')) {
    const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&accept-language=pt-BR&q=${encodeURIComponent(q)}`;
    const res = await fetch(fallbackUrl, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('Falha na busca de endereço');
    const list = await res.json();
    return (Array.isArray(list) ? list : []).map((item) => ({
      label: formatNominatimLabel(item) || item.display_name || 'Local encontrado',
      lat: Number(item.lat),
      lng: Number(item.lon),
    }));
  }

  throw new Error('Busca indisponível no momento');
}

// converte um clique (lat, lng) no mapa em nome de rua/cidade via Photon
async function reverseGeocodePoint(lat, lng) {
  try {
    const url = `https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = await res.json();
      const first = data?.features?.[0];
      if (first?.properties) {
        const label = formatPhotonLabel(first.properties);
        if (label) return label;
      }
    }
  } catch {
    // ignora e tenta fallback abaixo se estiver em http/https
  }

  if (window.location.protocol.startsWith('http')) {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=pt-BR&lat=${lat}&lon=${lng}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const data = await res.json();
        return formatNominatimLabel(data);
      }
    } catch {
      return '';
    }
  }
  return '';
}

// preenche a lista de sugestoes clicaveis abaixo do campo de busca de mapa
function renderAddressSuggestions(listEl, results, onPick) {
  if (!results.length) {
    listEl.innerHTML = '<div class="map-suggestion-empty">Nenhum local encontrado. Tente outro termo ou escolha direto no mapa.</div>';
    listEl.classList.remove('hidden');
    return;
  }

  listEl.innerHTML = results
    .map(
      (item, idx) => `<button type="button" class="map-suggestion-item" data-map-sug-idx="${idx}">
        <span>📍</span>
        <span>${escapeHtml(item.label)}</span>
      </button>`
    )
    .join('');
  listEl.classList.remove('hidden');

  listEl.onclick = (e) => {
    const btn = e.target.closest('[data-map-sug-idx]');
    if (!btn) return;
    const picked = results[Number(btn.dataset.mapSugIdx)];
    if (!picked) return;
    listEl.classList.add('hidden');
    listEl.innerHTML = '';
    onPick(picked);
  };
}

// busca enderecos direto no campo do compositor ou do modal de edicao (somente ao clicar em Buscar ou Enter)
async function runInlineMapSearch(ctx) {
  const refs = getMediaContextRefs(ctx);
  const query = refs.mapInput.value.trim();
  if (!query) {
    showToast('Digite um endereço ou nome de lugar para buscar.');
    return refs.mapInput.focus();
  }
  refs.mapSuggestions.innerHTML = '<div class="map-suggestion-empty">Buscando locais...</div>';
  refs.mapSuggestions.classList.remove('hidden');
  try {
    const results = await searchAddressPlaces(query);
    renderAddressSuggestions(refs.mapSuggestions, results, ({ label, lat, lng }) => {
      refs.mapInput.value = label;
      refs.setCoords({ lat, lng });
      renderMapPreview(ctx);
    });
  } catch {
    refs.mapSuggestions.innerHTML = '<div class="map-suggestion-empty">Sem resposta da busca agora. Você ainda pode usar o endereço digitado.</div>';
  }
}

// devolve o estilo vetorial do OpenFreeMap (100% gratuito, sem rastreamento e sem bloqueio por referer)
function getOpenFreeMapStyleUrl() {
  const isLight = els.html.getAttribute('data-theme') === 'light';
  return isLight
    ? 'https://tiles.openfreemap.org/styles/liberty'
    : 'https://tiles.openfreemap.org/styles/dark';
}

function syncMapPickerTheme() {
  if (!state.mapLibreMap) return;
  const theme = els.html.getAttribute('data-theme') || 'dark';
  if (state.mapLibreStyleTheme === theme) return;
  state.mapLibreStyleTheme = theme;
  state.mapLibreMap.setStyle(getOpenFreeMapStyleUrl());
}

// carrega o MapLibre GL JS sob demanda na primeira abertura do mapa para manter o site leve
function loadMapLibreOnDemand() {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  if (state.mapLibreLoaderPromise) return state.mapLibreLoaderPromise;

  const loadPair = (cssHref, jsSrc) =>
    new Promise((resolve, reject) => {
      if (!document.querySelector(`link[href="${cssHref}"]`)) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = cssHref;
        document.head.appendChild(link);
      }
      const script = document.createElement('script');
      script.src = jsSrc;
      script.async = true;
      script.onload = () => (window.maplibregl ? resolve(window.maplibregl) : reject(new Error('MapLibre não carregou')));
      script.onerror = () => reject(new Error('Erro ao baixar MapLibre'));
      document.head.appendChild(script);
    });

  state.mapLibreLoaderPromise = loadPair(
    'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css',
    'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js'
  ).catch(() =>
    loadPair(
      'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css',
      'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js'
    )
  ).catch((err) => {
    state.mapLibreLoaderPromise = null;
    throw err;
  });

  return state.mapLibreLoaderPromise;
}

// marca um ponto no mapa interativo, permite arrastar o pino e busca o endereco da rua
async function setMapPickerPoint(lat, lng, shouldReverse = true, presetLabel = '') {
  const coords = sanitizeCoords({ lat, lng });
  if (!coords) return;

  state.mapPickerDraft.lat = coords.lat;
  state.mapPickerDraft.lng = coords.lng;
  els.mapPickerCoordsText.textContent = `Coordenadas: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)} (arraste o pino se quiser ajustar)`;

  if (state.mapLibreMap && window.maplibregl) {
    if (!state.mapLibreMarker) {
      state.mapLibreMarker = new window.maplibregl.Marker({ draggable: true, color: '#38bdf8' })
        .setLngLat([coords.lng, coords.lat])
        .addTo(state.mapLibreMap);
      state.mapLibreMarker.on('dragend', () => {
        const pos = state.mapLibreMarker.getLngLat();
        setMapPickerPoint(pos.lat, pos.lng, true);
      });
    } else {
      state.mapLibreMarker.setLngLat([coords.lng, coords.lat]);
    }
  }

  if (presetLabel) {
    state.mapPickerDraft.address = presetLabel;
    els.mapPickerAddressInput.value = presetLabel;
    return;
  }

  if (shouldReverse) {
    els.mapPickerAddressInput.value = 'Buscando endereço deste ponto...';
    try {
      const label = await reverseGeocodePoint(coords.lat, coords.lng);
      const finalLabel = label || `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
      state.mapPickerDraft.address = finalLabel;
      els.mapPickerAddressInput.value = finalLabel;
    } catch {
      const fallback = `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
      state.mapPickerDraft.address = fallback;
      els.mapPickerAddressInput.value = fallback;
    }
  }
}

// abre o modal amplo com mapa vetorial OpenFreeMap clicavel para escolher o ponto exato
async function openMapPickerModal(target) {
  state.mapPickerTarget = target;
  const refs = getMediaContextRefs(target);
  const currentAddr = refs.mapInput.value.trim();
  const currentCoords = refs.getCoords();

  state.mapPickerDraft = {
    lat: currentCoords?.lat ?? null,
    lng: currentCoords?.lng ?? null,
    address: currentAddr,
  };

  els.mapPickerSearchInput.value = currentAddr;
  els.mapPickerAddressInput.value = currentAddr;
  els.mapPickerResults.classList.add('hidden');
  els.mapPickerResults.innerHTML = '';
  els.mapPickerCoordsText.textContent = currentCoords
    ? `Coordenadas: ${currentCoords.lat.toFixed(5)}, ${currentCoords.lng.toFixed(5)}`
    : 'Clique em qualquer ponto do mapa ou pesquise um endereço acima';

  els.mapPickerStatus.textContent = 'Carregando mapa interativo...';
  els.mapPickerStatus.classList.remove('hidden');
  els.mapPickerBackdrop.classList.remove('hidden');
  pushMobileLayer('modal:mapPicker');

  try {
    const maplibregl = await loadMapLibreOnDemand();
    els.mapPickerStatus.classList.add('hidden');

    if (!state.mapLibreMap) {
      const currentTheme = els.html.getAttribute('data-theme') || 'dark';
      state.mapLibreStyleTheme = currentTheme;
      state.mapLibreMap = new maplibregl.Map({
        container: els.mapPickerCanvas,
        style: getOpenFreeMapStyleUrl(),
        center: [-51.925, -14.235],
        zoom: 3.6,
        attributionControl: true,
      });
      state.mapLibreMap.addControl(new maplibregl.NavigationControl(), 'top-right');
      state.mapLibreMap.on('click', (ev) => {
        setMapPickerPoint(ev.lngLat.lat, ev.lngLat.lng, true);
      });
    } else {
      syncMapPickerTheme();
    }

    // garante que o mapa recalcule o tamanho depois que o modal ficou visivel
    setTimeout(() => state.mapLibreMap?.resize(), 120);

    if (currentCoords) {
      state.mapLibreMap.jumpTo({ center: [currentCoords.lng, currentCoords.lat], zoom: 15.5 });
      setMapPickerPoint(currentCoords.lat, currentCoords.lng, false, currentAddr);
    } else {
      if (state.mapLibreMarker) {
        state.mapLibreMarker.remove();
        state.mapLibreMarker = null;
      }
      if (currentAddr) {
        try {
          const found = await searchAddressPlaces(currentAddr);
          if (found.length) {
            const first = found[0];
            state.mapLibreMap.jumpTo({ center: [first.lng, first.lat], zoom: 15 });
            setMapPickerPoint(first.lat, first.lng, false, currentAddr);
          }
        } catch {
          // mantem visao padrao se a busca inicial falhar
        }
      }
    }
  } catch {
    els.mapPickerStatus.innerHTML =
      '<strong>Mapa interativo indisponível no momento</strong><span>Verifique sua conexão com a internet. Você ainda pode digitar o endereço normalmente abaixo.</span>';
    els.mapPickerStatus.classList.remove('hidden');
  }
}

function closeMapPickerModal(fromPopstate = false) {
  state.mapPickerTarget = null;
  els.mapPickerResults.classList.add('hidden');
  els.mapPickerBackdrop.classList.add('hidden');
  popMobileLayer('modal:mapPicker', fromPopstate);
}

function confirmMapPicker() {
  if (!state.mapPickerTarget) return;
  const finalAddress = els.mapPickerAddressInput.value.trim();
  const coords = sanitizeCoords({ lat: state.mapPickerDraft.lat, lng: state.mapPickerDraft.lng });
  if (!finalAddress && !coords) {
    showToast('Clique no mapa ou digite um endereço antes de confirmar.');
    return els.mapPickerSearchInput.focus();
  }

  const target = state.mapPickerTarget;
  const refs = getMediaContextRefs(target);
  refs.mapInput.value = finalAddress || `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
  refs.setCoords(coords);
  refs.mapSuggestions.classList.add('hidden');
  closeMapPickerModal();
  renderMapPreview(target);
}

async function searchInsideMapPicker() {
  const q = els.mapPickerSearchInput.value.trim();
  if (!q) {
    showToast('Digite um endereço ou lugar para pesquisar.');
    return els.mapPickerSearchInput.focus();
  }
  els.mapPickerResults.innerHTML = '<div class="map-suggestion-empty">Buscando locais...</div>';
  els.mapPickerResults.classList.remove('hidden');
  try {
    const results = await searchAddressPlaces(q);
    renderAddressSuggestions(els.mapPickerResults, results, ({ label, lat, lng }) => {
      if (state.mapLibreMap) state.mapLibreMap.flyTo({ center: [lng, lat], zoom: 15.5, essential: true });
      setMapPickerPoint(lat, lng, false, label);
    });
  } catch {
    els.mapPickerResults.innerHTML = '<div class="map-suggestion-empty">Não foi possível pesquisar agora. Clique direto no mapa para marcar o local.</div>';
  }
}

function locateUserInMapPicker() {
  if (!navigator.geolocation) {
    return showToast('Seu navegador não suporta geolocalização.');
  }
  showToast('Buscando sua localização (uso apenas local)...');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      if (state.mapLibreMap) state.mapLibreMap.flyTo({ center: [longitude, latitude], zoom: 15.5, essential: true });
      setMapPickerPoint(latitude, longitude, true);
    },
    () => showToast('Não foi possível obter sua localização (verifique a permissão do navegador).'),
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

export {
  extractYouTubeId,
  renderMapBlockHtml,
  renderYouTubeBlockHtml,
  stopYouTubeByPrefix,
  handleMediaButtonClick,
  getMediaContextRefs,
  clearYouTubePreview,
  fetchYouTubeMeta,
  renderYouTubePreview,
  clearMapPreview,
  renderMapPreview,
  scheduleMapPreview,
  formatNominatimLabel,
  formatPhotonLabel,
  searchAddressPlaces,
  reverseGeocodePoint,
  renderAddressSuggestions,
  runInlineMapSearch,
  getOpenFreeMapStyleUrl,
  syncMapPickerTheme,
  loadMapLibreOnDemand,
  setMapPickerPoint,
  openMapPickerModal,
  closeMapPickerModal,
  confirmMapPicker,
  searchInsideMapPicker,
  locateUserInMapPicker,
};
