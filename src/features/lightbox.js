// modal de detalhes da imagem com zoom por pinca, arraste, duplo toque e rolagem no mouse
import { state, els } from '../state/store.js';
import { escapeHtml } from '../utils/sanitize.js';
import { renderMarkdownHtml, formatDateFull } from '../utils/format.js';
import { pushMobileLayer, popMobileLayer, bindSafeBackdropClose } from '../utils/viewport.js';

function applyLightboxTransform() {
  const z = state.lightboxZoom;
  z.scale = Math.max(1, Math.min(4, z.scale));
  if (z.scale <= 1.02) {
    z.scale = 1;
    z.tx = 0;
    z.ty = 0;
    els.lightboxImg.style.transform = '';
    els.lightboxStage.classList.remove('is-zoomed');
    els.lightboxZoomBadge.classList.add('hidden');
    return;
  }

  const stageRect = els.lightboxStage.getBoundingClientRect();
  const maxX = Math.max(40, (stageRect.width * (z.scale - 1)) / 2 + 40);
  const maxY = Math.max(40, (stageRect.height * (z.scale - 1)) / 2 + 40);
  z.tx = Math.max(-maxX, Math.min(maxX, z.tx));
  z.ty = Math.max(-maxY, Math.min(maxY, z.ty));

  els.lightboxImg.style.transform = `translate3d(${z.tx}px, ${z.ty}px, 0) scale(${z.scale})`;
  els.lightboxStage.classList.add('is-zoomed');
  els.lightboxZoomBadge.textContent = `${z.scale.toFixed(1)}× · 2× toque para resetar`;
  els.lightboxZoomBadge.classList.remove('hidden');
}

function resetLightboxZoom() {
  state.lightboxZoom = { scale: 1, tx: 0, ty: 0 };
  applyLightboxTransform();
}

function openImageModal(post) {
  const images = post.imagens || [];
  if (!images.length) return;

  resetLightboxZoom();
  els.lightboxTitle.textContent = post.titulo || '';
  els.lightboxTitle.classList.toggle('hidden', !post.titulo);
  els.lightboxDate.textContent = formatDateFull(post.criadoEm);
  els.lightboxImg.src = images[0].dataUrl;
  els.lightboxImg.alt = post.titulo || 'Imagem do card';

  els.lightboxThumbs.classList.toggle('hidden', images.length <= 1);
  els.lightboxThumbs.innerHTML =
    images.length > 1
      ? images
          .map(
            (img, idx) => `<button type="button" class="image-modal-thumb ${idx === 0 ? 'active' : ''}" data-thumb-src="${escapeHtml(img.dataUrl)}"><img src="${escapeHtml(img.dataUrl)}" alt="" /></button>`
          )
          .join('')
      : '';

  els.lightboxDesc.innerHTML = post.descricao ? `<div class="md-rendered">${renderMarkdownHtml(post.descricao)}</div>` : '';
  els.lightboxDesc.classList.toggle('hidden', !post.descricao);
  els.lightbox.classList.remove('hidden');
  pushMobileLayer('modal:lightbox');
}

function closeLightbox(fromPopstate = false) {
  resetLightboxZoom();
  els.lightbox.classList.add('hidden');
  els.lightboxImg.src = '';
  els.lightboxThumbs.innerHTML = '';
  popMobileLayer('modal:lightbox', fromPopstate);
}

function bindLightboxEvents() {
  // modal de imagem (com zoom por pinca, arraste e duplo toque na foto aberta)
  els.lightboxClose.addEventListener('click', closeLightbox);
  bindSafeBackdropClose(els.lightbox, closeLightbox);
  els.lightboxThumbs.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-thumb-src]');
    if (!btn) return;
    resetLightboxZoom();
    els.lightboxImg.src = btn.dataset.thumbSrc;
    els.lightboxThumbs.querySelectorAll('.image-modal-thumb').forEach((b) => b.classList.toggle('active', b === btn));
  });
  
  let lbPinchDist = 0;
  let lbPinchScaleStart = 1;
  let lbPanStartX = 0;
  let lbPanStartY = 0;
  let lbTxStart = 0;
  let lbTyStart = 0;
  let lbLastTapAt = 0;
  let lbLastTapX = 0;
  let lbLastTapY = 0;
  
  els.lightboxStage.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 2) {
        const [t0, t1] = e.touches;
        lbPinchDist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
        lbPinchScaleStart = state.lightboxZoom.scale;
        lbPanStartX = (t0.clientX + t1.clientX) / 2;
        lbPanStartY = (t0.clientY + t1.clientY) / 2;
        lbTxStart = state.lightboxZoom.tx;
        lbTyStart = state.lightboxZoom.ty;
        return;
      }
      if (e.touches.length === 1) {
        const t = e.touches[0];
        const now = Date.now();
        if (now - lbLastTapAt < 280 && Math.hypot(t.clientX - lbLastTapX, t.clientY - lbLastTapY) < 32) {
          lbLastTapAt = 0;
          if (state.lightboxZoom.scale > 1.05) {
            resetLightboxZoom();
          } else {
            state.lightboxZoom = { scale: 2.2, tx: 0, ty: 0 };
            applyLightboxTransform();
          }
          return;
        }
        lbLastTapAt = now;
        lbLastTapX = t.clientX;
        lbLastTapY = t.clientY;
        lbPanStartX = t.clientX;
        lbPanStartY = t.clientY;
        lbTxStart = state.lightboxZoom.tx;
        lbTyStart = state.lightboxZoom.ty;
      }
    },
    { passive: true }
  );
  
  els.lightboxStage.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length === 2 && lbPinchDist > 0) {
        e.preventDefault();
        const [t0, t1] = e.touches;
        const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
        const midX = (t0.clientX + t1.clientX) / 2;
        const midY = (t0.clientY + t1.clientY) / 2;
        state.lightboxZoom.scale = lbPinchScaleStart * (dist / lbPinchDist);
        state.lightboxZoom.tx = lbTxStart + (midX - lbPanStartX);
        state.lightboxZoom.ty = lbTyStart + (midY - lbPanStartY);
        applyLightboxTransform();
        return;
      }
      if (e.touches.length === 1 && state.lightboxZoom.scale > 1.02) {
        e.preventDefault();
        const t = e.touches[0];
        state.lightboxZoom.tx = lbTxStart + (t.clientX - lbPanStartX);
        state.lightboxZoom.ty = lbTyStart + (t.clientY - lbPanStartY);
        applyLightboxTransform();
      }
    },
    { passive: false }
  );
  
  els.lightboxStage.addEventListener(
    'touchend',
    (e) => {
      if (e.touches.length < 2) lbPinchDist = 0;
      if (e.touches.length === 1) {
        lbPanStartX = e.touches[0].clientX;
        lbPanStartY = e.touches[0].clientY;
        lbTxStart = state.lightboxZoom.tx;
        lbTyStart = state.lightboxZoom.ty;
      }
    },
    { passive: true }
  );
  
  els.lightboxImg.addEventListener('dblclick', () => {
    if (state.lightboxZoom.scale > 1.05) resetLightboxZoom();
    else {
      state.lightboxZoom = { scale: 2, tx: 0, ty: 0 };
      applyLightboxTransform();
    }
  });
  
  els.lightboxStage.addEventListener(
    'wheel',
    (e) => {
      if (els.lightbox.classList.contains('hidden')) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.16 : 0.86;
      state.lightboxZoom.scale = state.lightboxZoom.scale * factor;
      applyLightboxTransform();
    },
    { passive: false }
  );

}

export {
  applyLightboxTransform,
  resetLightboxZoom,
  openImageModal,
  closeLightbox,
  bindLightboxEvents,
};
