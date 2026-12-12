// editor-core.mjs — inti editor video VaultDL: model timeline, animasi teks (masuk/keluar + 9 posisi),
// chart mapping + auto-motion masuk/keluar (tarik kursor, fade in/out, delete/hapus balik) + bubble/awan,
// render/ekspor offline (video, foto di track video, solid beat), auto-reframe (Split-Screen & Podcast),
// ekstraksi audio 30–60 menit, gelombang suara, dan penyiapan audio transkripsi.
import {
  Input, Output, BlobSource, ALL_FORMATS, Mp4OutputFormat, WebMOutputFormat, BufferTarget,
  CanvasSink, AudioBufferSink, CanvasSource, AudioBufferSource,
  getFirstEncodableVideoCodec, getFirstEncodableAudioCodec,
  QUALITY_LOW, QUALITY_MEDIUM, QUALITY_HIGH, QUALITY_VERY_HIGH,
} from './mediabunny.min.mjs';

export const FONTS = {
  sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, Menlo, Consolas, monospace',
  impact: 'Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif',
};
export const QUALITY = { low: QUALITY_LOW, medium: QUALITY_MEDIUM, high: QUALITY_HIGH, veryhigh: QUALITY_VERY_HIGH };
const SR = 48000;
const makeCanvas = (w, h) => typeof OffscreenCanvas !== 'undefined'
  ? new OffscreenCanvas(w, h)
  : Object.assign(document.createElement('canvas'), { width: w, height: h });

/* ---------------- preset layout split-screen livestream ---------------- */
export const SPLIT_PRESETS = {
  'bottom-right': {
    label: 'Kamera Kanan Bawah',
    topRatio: 0.38,
    swap: false,
    cam: { x: 0.72, y: 0.62, w: 0.27, h: 0.35 },
    game: { x: 0.14, y: 0.0, w: 0.72, h: 1.0 },
  },
  'bottom-left': {
    label: 'Kamera Kiri Bawah',
    topRatio: 0.38,
    swap: false,
    cam: { x: 0.01, y: 0.62, w: 0.27, h: 0.35 },
    game: { x: 0.14, y: 0.0, w: 0.72, h: 1.0 },
  },
  'top-right': {
    label: 'Kamera Kanan Atas',
    topRatio: 0.38,
    swap: false,
    cam: { x: 0.72, y: 0.03, w: 0.27, h: 0.35 },
    game: { x: 0.14, y: 0.0, w: 0.72, h: 1.0 },
  },
  'top-left': {
    label: 'Kamera Kiri Atas',
    topRatio: 0.38,
    swap: false,
    cam: { x: 0.01, y: 0.03, w: 0.27, h: 0.35 },
    game: { x: 0.14, y: 0.0, w: 0.72, h: 1.0 },
  },
  'left-mid': {
    label: 'Kamera Kiri Tengah',
    topRatio: 0.38,
    swap: false,
    cam: { x: 0.01, y: 0.30, w: 0.27, h: 0.38 },
    game: { x: 0.20, y: 0.0, w: 0.74, h: 1.0 },
  },
  'right-mid': {
    label: 'Kamera Kanan Tengah',
    topRatio: 0.38,
    swap: false,
    cam: { x: 0.72, y: 0.30, w: 0.27, h: 0.38 },
    game: { x: 0.06, y: 0.0, w: 0.74, h: 1.0 },
  },
};

/* ---------------- model ---------------- */
export const srcLen = c => Math.max(0, c.out - c.in);
export const clipLen = c => srcLen(c) / (c.speed || 1);
export function videoLayout(p) {
  let t = 0;
  return p.v.map(clip => { const s = t; t += clipLen(clip); return { clip, start: s, end: t }; });
}
export function audioEnd(p) { return p.a.reduce((m, c) => Math.max(m, c.start + clipLen(c)), 0); }
export function projectDuration(p) {
  const v = p.v.reduce((s, c) => s + clipLen(c), 0);
  if (v > 0) return v;
  const a = audioEnd(p);
  if (a > 0) return a;
  const dMax = (p.d || []).reduce((m, x) => Math.max(m, x.end || 0), 0);
  const tMax = (p.t || []).reduce((m, x) => Math.max(m, x.end || 0), 0);
  return Math.max(dMax, tMax);
}

/* ---------------- bingkai video: normal / split-screen / podcast tracking ---------------- */
const clampVal = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function placeFrame(sw, sh, W, H, fit, zoom = 1, ox = 0, oy = 0) {
  let k = fit === 'fill' ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh);
  k *= zoom || 1;
  const w = sw * k, h = sh * k;
  return { x: (W - w) / 2 + (ox || 0) * W, y: (H - h) / 2 + (oy || 0) * H, w, h };
}

export function drawCropCover(ctx, src, imgW, imgH, crop, dx, dy, dw, dh) {
  if (!crop || dw <= 0 || dh <= 0) return;
  const cx = clampVal(crop.x ?? 0, 0, 0.98);
  const cy = clampVal(crop.y ?? 0, 0, 0.98);
  const cw = clampVal(crop.w ?? 1, 0.02, 1 - cx);
  const ch = clampVal(crop.h ?? 1, 0.02, 1 - cy);

  const sx = cx * imgW, sy = cy * imgH;
  const sw = Math.max(2, cw * imgW), sh = Math.max(2, ch * imgH);

  const srcAsp = sw / sh, dstAsp = dw / dh;
  let csx = sx, csy = sy, csw = sw, csh = sh;
  if (srcAsp > dstAsp) {
    csw = sh * dstAsp;
    csx = sx + (sw - csw) / 2;
  } else {
    csh = sw / dstAsp;
    csy = sy + (sh - csh) / 2;
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, csx, csy, csw, csh, dx, dy, dw, dh);
  ctx.restore();
}

export function samplePodcastTrack(track, srcTime, smooth = false) {
  if (!Array.isArray(track) || !track.length) return { ox: 0, oy: 0, zoom: 1 };
  if (track.length === 1 || srcTime <= track[0].t) return track[0];
  const last = track[track.length - 1];
  if (srcTime >= last.t) return last;

  let idx = 0;
  for (let i = 0; i < track.length - 1; i++) {
    if (srcTime >= track[i].t && srcTime < track[i + 1].t) { idx = i; break; }
  }
  const a = track[idx], b = track[idx + 1];
  if (!smooth) return a;
  const dt = Math.max(1e-4, b.t - a.t);
  const win = Math.min(0.35, dt);
  const rem = b.t - srcTime;
  if (rem > win) return a;
  const u = clampVal(1 - rem / win, 0, 1);
  const e = u * u * (3 - 2 * u);
  return {
    ox: (a.ox || 0) + ((b.ox || 0) - (a.ox || 0)) * e,
    oy: (a.oy || 0) + ((b.oy || 0) - (a.oy || 0)) * e,
    zoom: (a.zoom || 1) + ((b.zoom || 1) - (a.zoom || 1)) * e,
  };
}

let _bg = null;
function blurBackdrop(ctx, src, sw, sh, W, H) {
  const bw = Math.max(8, Math.round(W / 14)), bh = Math.max(8, Math.round(H / 14));
  if (!_bg || _bg.width !== bw || _bg.height !== bh) _bg = makeCanvas(bw, bh);
  const b = _bg.getContext('2d'), p = placeFrame(sw, sh, bw, bh, 'fill', 1.1);
  b.drawImage(src, p.x, p.y, p.w, p.h);
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(_bg, 0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(0, 0, W, H); ctx.restore();
}

export function drawVideoFrame(ctx, src, sw, sh, W, H, clip, fit, srcTime = 0) {
  if (!sw || !sh) return;

  if (clip && clip.layout === 'split' && clip.split) {
    const sp = clip.split;
    const ratio = clampVal(sp.topRatio ?? 0.38, 0.2, 0.7);
    const topH = Math.round(H * ratio);
    const botH = H - topH;
    const topCrop = sp.swap ? sp.game : sp.cam;
    const botCrop = sp.swap ? sp.cam : sp.game;

    drawCropCover(ctx, src, sw, sh, topCrop, 0, 0, W, topH);
    drawCropCover(ctx, src, sw, sh, botCrop, 0, topH, W, botH);

    if (sp.divider !== false) {
      const dh = Math.max(2, Math.round(H * 0.003));
      ctx.fillStyle = typeof sp.divider === 'string' ? sp.divider : '#09090b';
      ctx.fillRect(0, topH - Math.floor(dh / 2), W, dh);
    }
    return;
  }

  if (clip && clip.layout === 'podcast') {
    const kf = samplePodcastTrack(clip.track, srcTime, !!clip.trackSmooth);
    const zoom = Math.max(1, (kf.zoom || 1) * (clip.zoom || 1));
    const baseK = Math.max(W / sw, H / sh) * zoom;
    const dw = sw * baseK, dh = sh * baseK;
    const maxOx = Math.max(0, (dw - W) / (2 * W));
    const maxOy = Math.max(0, (dh - H) / (2 * H));
    const ox = clampVal((kf.ox || 0) + (clip.ox || 0), -maxOx, maxOx);
    const oy = clampVal((kf.oy || 0) + (clip.oy || 0), -maxOy, maxOy);
    const p = placeFrame(sw, sh, W, H, 'fill', zoom, ox, oy);
    ctx.drawImage(src, p.x, p.y, p.w, p.h);
    return;
  }

  if (fit === 'blur') blurBackdrop(ctx, src, sw, sh, W, H);
  const p = placeFrame(sw, sh, W, H, fit === 'fill' ? 'fill' : 'fit', clip && clip.zoom, clip && clip.ox, clip && clip.oy);
  ctx.drawImage(src, p.x, p.y, p.w, p.h);
}

/* ---------------- overlay gambar ---------------- */
export function drawOverlay(ctx, img, iw, ih, ov, W, H) {
  const w = Math.max(2, ov.w * W), h = w * ih / iw;
  ctx.save(); ctx.globalAlpha = ov.op ?? 1;
  ctx.drawImage(img, ov.x * W - w / 2, ov.y * H - h / 2, w, h);
  ctx.restore();
  return { x: ov.x * W - w / 2, y: ov.y * H - h / 2, w, h };
}

/* ---------------- HELPER ANIMASI UMUM (MASUK & KELUAR) ---------------- */
const easeInOutCubic = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
const easeOutBack = x => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

function computeBoxAnim(fullText, curTime, start, end, animIn, animOut, animDur, W, H) {
  let alpha = 1, scale = 1, dx = 0, dy = 0, dispText = String(fullText || '');
  if (curTime == null || start == null || end == null) {
    return { alpha, scale, dx, dy, dispText };
  }
  const total = Math.max(0.05, end - start);
  const d = clampVal(animDur ?? 0.35, 0.08, Math.max(0.08, total / 2));
  const elIn = curTime - start;
  const elOut = end - curTime;
  const aIn = animIn || 'none';
  const aOut = animOut || 'none';

  if (elIn < 0) return { alpha: 0, scale: 0.01, dx: 0, dy: 0, dispText: '' };

  if (aIn !== 'none' && elIn < d) {
    const u = clampVal(elIn / d, 0, 1);
    const e = easeOutCubic(u);
    if (aIn === 'fade') {
      alpha *= e;
    } else if (aIn === 'pop') {
      alpha *= clampVal(u * 2.5, 0, 1);
      scale *= Math.max(0.01, easeOutBack(u));
    } else if (aIn === 'slide-up') {
      alpha *= e; dy += (1 - e) * H * 0.06;
    } else if (aIn === 'slide-down') {
      alpha *= e; dy -= (1 - e) * H * 0.06;
    } else if (aIn === 'slide-left') {
      alpha *= e; dx += (1 - e) * W * 0.08;
    } else if (aIn === 'slide-right') {
      alpha *= e; dx -= (1 - e) * W * 0.08;
    } else if (aIn === 'type') {
      const k = Math.max(1, Math.ceil(dispText.length * u));
      dispText = dispText.slice(0, k);
    }
  }

  if (aOut !== 'none' && elOut < d) {
    const u = clampVal(elOut / d, 0, 1); // 1 -> 0
    const e = easeInOutCubic(u);
    if (aOut === 'fade') {
      alpha *= e;
    } else if (aOut === 'pop') {
      alpha *= clampVal(u * 2.2, 0, 1);
      scale *= Math.max(0.01, e);
    } else if (aOut === 'slide-up') {
      alpha *= e; dy -= (1 - e) * H * 0.06;
    } else if (aOut === 'slide-down') {
      alpha *= e; dy += (1 - e) * H * 0.06;
    } else if (aOut === 'slide-left') {
      alpha *= e; dx -= (1 - e) * W * 0.08;
    } else if (aOut === 'slide-right') {
      alpha *= e; dx += (1 - e) * W * 0.08;
    } else if (aOut === 'delete') {
      const k = Math.max(0, Math.floor(dispText.length * u));
      dispText = dispText.slice(0, k);
      if (u < 0.25) alpha *= u / 0.25;
      if (!dispText && u < 0.15) alpha = 0;
    }
  }

  return { alpha: clampVal(alpha, 0, 1), scale, dx, dy, dispText };
}

/* ---------------- CHART MAPPING + AUTO-MOTION MASUK/KELUAR + KURSOR + BUBBLE / AWAN ---------------- */
function hexToRgba(hex, alpha = 1) {
  const s = String(hex || '#c5a46d').replace('#', '').trim();
  let r = 197, g = 164, b = 109;
  if (s.length === 3) {
    r = parseInt(s[0] + s[0], 16); g = parseInt(s[1] + s[1], 16); b = parseInt(s[2] + s[2], 16);
  } else if (s.length >= 6) {
    r = parseInt(s.slice(0, 2), 16); g = parseInt(s.slice(2, 4), 16); b = parseInt(s.slice(4, 6), 16);
  }
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return `rgba(197,164,109,${alpha})`;
  return `rgba(${r},${g},${b},${clampVal(alpha, 0, 1)})`;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawBadgePill(ctx, text, x, y, bg, color, sc, align = 'left') {
  const txt = String(text || '').trim();
  if (!txt) return;
  const fs = Math.max(10, Math.round(12 * sc));
  ctx.save();
  ctx.font = `800 ${fs}px ${FONTS.sans}`;
  const tw = ctx.measureText(txt).width;
  const px = Math.round(7 * sc), py = Math.round(3.5 * sc);
  const bw = tw + px * 2, bh = fs + py * 2;
  const bx = align === 'center' ? x - bw / 2 : (align === 'right' ? x - bw : x);
  const by = y - bh / 2;
  roundRectPath(ctx, bx, by, bw, bh, Math.round(5 * sc));
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, bx + bw / 2, by + bh / 2 + 0.5);
  ctx.restore();
}

function drawMotionCursor(ctx, x, y, type, sc, alpha, dragging = true, accent = '#22d3ee', erasing = false) {
  if (!type || type === 'none' || alpha <= 0.01) return;
  const ringCol = erasing ? '#f43f5e' : accent;
  ctx.save();
  ctx.globalAlpha = clampVal(alpha, 0, 1);

  if (dragging) {
    ctx.beginPath();
    ctx.arc(x, y, (erasing ? 12 : 10) * sc, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(ringCol, erasing ? 0.30 : 0.22);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 4.2 * sc, 0, Math.PI * 2);
    ctx.fillStyle = ringCol;
    ctx.fill();
  }

  ctx.translate(x, y);
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 7 * sc;
  ctx.shadowOffsetY = 2.5 * sc;

  if (type === 'crosshair') {
    const r = 13 * sc;
    ctx.strokeStyle = erasing ? '#fecdd3' : '#ffffff';
    ctx.lineWidth = Math.max(1.5, 2 * sc);
    ctx.beginPath();
    ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
    ctx.moveTo(0, -r); ctx.lineTo(0, r);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 4 * sc, 0, Math.PI * 2);
    ctx.strokeStyle = ringCol;
    ctx.stroke();
  } else if (type === 'pointer') {
    const s = 1.15 * sc;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 21 * s);
    ctx.lineTo(5.2 * s, 16.2 * s);
    ctx.lineTo(9.2 * s, 24.5 * s);
    ctx.lineTo(12.6 * s, 22.8 * s);
    ctx.lineTo(8.8 * s, 14.8 * s);
    ctx.lineTo(15.5 * s, 14.8 * s);
    ctx.closePath();
    ctx.fillStyle = erasing ? '#ffe4e6' : '#ffffff';
    ctx.fill();
    ctx.lineWidth = Math.max(1.4, 1.8 * s);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = erasing ? '#9f1239' : '#111114';
    ctx.stroke();
  } else {
    const s = 1.25 * sc;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(2.4 * s, 0, 3.1 * s, 1.5 * s, 3.1 * s, 3.4 * s);
    ctx.lineTo(3.1 * s, 11.4 * s);
    ctx.bezierCurveTo(4.2 * s, 10.2 * s, 7.2 * s, 10.3 * s, 7.3 * s, 12.6 * s);
    ctx.lineTo(7.3 * s, 13.8 * s);
    ctx.bezierCurveTo(8.5 * s, 11.5 * s, 11.2 * s, 11.8 * s, 11.3 * s, 14.1 * s);
    ctx.lineTo(11.3 * s, 15.3 * s);
    ctx.bezierCurveTo(12.4 * s, 13.4 * s, 14.8 * s, 14.0 * s, 14.8 * s, 16.2 * s);
    ctx.lineTo(14.8 * s, 20.6 * s);
    ctx.bezierCurveTo(14.8 * s, 25.5 * s, 11.2 * s, 28.4 * s, 5.2 * s, 28.4 * s);
    ctx.lineTo(1.2 * s, 28.4 * s);
    ctx.bezierCurveTo(-2.6 * s, 28.4 * s, -5.0 * s, 25.4 * s, -6.5 * s, 21.8 * s);
    ctx.lineTo(-9.2 * s, 16.8 * s);
    ctx.bezierCurveTo(-10.2 * s, 14.9 * s, -8.5 * s, 12.8 * s, -6.4 * s, 13.6 * s);
    ctx.lineTo(-3.1 * s, 16.0 * s);
    ctx.lineTo(-3.1 * s, 3.4 * s);
    ctx.bezierCurveTo(-3.1 * s, 1.5 * s, -2.4 * s, 0, 0, 0);
    ctx.closePath();

    ctx.fillStyle = erasing ? '#ffe4e6' : '#ffffff';
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, 1.85 * s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = erasing ? '#9f1239' : '#111114';
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.beginPath();
    ctx.moveTo(3.1 * s, 12.2 * s); ctx.lineTo(3.1 * s, 17.5 * s);
    ctx.moveTo(7.3 * s, 13.5 * s); ctx.lineTo(7.3 * s, 18.2 * s);
    ctx.moveTo(11.3 * s, 15.0 * s); ctx.lineTo(11.3 * s, 19.0 * s);
    ctx.lineWidth = Math.max(1, 1.2 * s);
    ctx.strokeStyle = erasing ? 'rgba(159,18,57,0.55)' : 'rgba(17,17,20,0.55)';
    ctx.stroke();
  }
  ctx.restore();
}

function wrapCalloutLines(ctx, text, maxW) {
  const out = [];
  for (const para of String(text || '').split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(''); continue; }
    let cur = '';
    for (const w of words) {
      const cand = cur ? cur + ' ' + w : w;
      if (cur && ctx.measureText(cand).width > maxW) { out.push(cur); cur = w; }
      else cur = cand;
    }
    if (cur) out.push(cur);
  }
  return out.length ? out : [''];
}

function drawCalloutBox(ctx, fullText, dispText, cx, cy, ax, ay, style, bg, fg, accent, sizePct, anim, W, H) {
  const txt = String(fullText || '').trim();
  if (!txt) return null;

  const sc = Math.max(0.75, Math.min(W, H) / 480);
  const fs = Math.max(10, Math.round(((sizePct || 3.4) / 100) * H));
  ctx.save();
  ctx.font = `700 ${fs}px ${FONTS.sans}`;
  const maxW = Math.max(110, W * 0.44);
  const fullLines = wrapCalloutLines(ctx, txt, maxW);
  const dispLines = wrapCalloutLines(ctx, dispText, maxW);
  const lh = fs * 1.32;
  let tw = 0;
  for (const ln of fullLines) tw = Math.max(tw, ctx.measureText(ln).width);

  const padX = style === 'cloud' ? fs * 1.15 : fs * 0.78;
  const padY = style === 'cloud' ? fs * 0.82 : fs * 0.56;
  const bw = Math.max(fs * 3.4, tw + padX * 2);
  const bh = Math.max(fs * 2.1, fullLines.length * lh + padY * 2);
  const bx = cx - bw / 2, by = cy - bh / 2;

  if (anim.alpha <= 0.01 || anim.scale <= 0.01) {
    ctx.restore();
    return { x: bx, y: by, w: bw, h: bh };
  }

  ctx.globalAlpha *= anim.alpha;
  ctx.translate(cx + anim.dx, cy + anim.dy);
  ctx.scale(anim.scale, anim.scale);
  ctx.translate(-cx, -cy);

  ctx.shadowColor = 'rgba(0,0,0,0.48)';
  ctx.shadowBlur = 14 * sc;
  ctx.shadowOffsetY = 4 * sc;

  const borderCol = accent || '#c5a46d';
  const fillCol = bg || (style === 'cloud' ? '#f8fafc' : '#111317');
  const textCol = fg || (style === 'cloud' ? '#0f172a' : '#f4f4f6');

  if (style === 'cloud') {
    const dx = ax - cx, dy = ay - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > Math.min(bw, bh) * 0.35) {
      const dots = [
        { f: 0.60, r: Math.max(4.5, 6.2 * sc) },
        { f: 0.76, r: Math.max(3.2, 4.4 * sc) },
        { f: 0.89, r: Math.max(2.0, 2.8 * sc) },
      ];
      for (const dt of dots) {
        const px = cx + dx * dt.f, py = cy + dy * dt.f;
        ctx.beginPath();
        ctx.arc(px, py, dt.r, 0, Math.PI * 2);
        ctx.fillStyle = fillCol;
        ctx.fill();
        ctx.lineWidth = Math.max(1.2, 1.6 * sc);
        ctx.strokeStyle = borderCol;
        ctx.stroke();
      }
    }

    const rx = bw * 0.44, ry = bh * 0.44;
    const bumps = [];
    const nTop = Math.max(3, Math.round(bw / (fs * 1.9)));
    for (let i = 0; i < nTop; i++) {
      const u = nTop === 1 ? 0.5 : i / (nTop - 1);
      const px = bx + bw * (0.16 + u * 0.68);
      const arch = Math.sin(u * Math.PI) * bh * 0.14;
      const r = fs * (0.85 + 0.32 * Math.sin(u * Math.PI));
      bumps.push([px, by + bh * 0.16 - arch, r]);
      bumps.push([px, by + bh * 0.84 + arch * 0.4, r * 0.92]);
    }
    bumps.push([bx + bw * 0.11, cy, bh * 0.38]);
    bumps.push([bx + bw * 0.89, cy, bh * 0.38]);

    ctx.strokeStyle = borderCol;
    ctx.lineWidth = Math.max(2.6, 3.6 * sc);
    for (const [px, py, r] of bumps) { ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.fillStyle = fillCol;
    roundRectPath(ctx, cx - rx, cy - ry, rx * 2, ry * 2, ry * 0.6);
    ctx.fill();
    for (const [px, py, r] of bumps) { ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); }
  } else {
    const r = Math.min(14 * sc, bh / 2.2);
    const dx = ax - cx, dy = ay - cy;
    const dist = Math.hypot(dx, dy);
    const hasTail = dist > Math.min(bw, bh) * 0.42;

    if (hasTail) {
      const ang = Math.atan2(dy, dx);
      const ux = Math.cos(ang), uy = Math.sin(ang);
      const baseR = Math.min(bw * 0.42, bh * 0.42);
      const bx0 = cx + ux * baseR * 0.7, by0 = cy + uy * baseR * 0.7;
      const px = -uy * 8.5 * sc, py = ux * 8.5 * sc;
      const tipX = cx + dx * 0.92, tipY = cy + dy * 0.92;

      ctx.beginPath();
      ctx.moveTo(bx0 + px, by0 + py);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(bx0 - px, by0 - py);
      ctx.closePath();
      ctx.fillStyle = fillCol;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, 2 * sc);
      ctx.strokeStyle = borderCol;
      ctx.stroke();
    }

    roundRectPath(ctx, bx, by, bw, bh, r);
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.lineWidth = Math.max(1.5, 2 * sc);
    ctx.strokeStyle = borderCol;
    ctx.stroke();

    if (hasTail) {
      roundRectPath(ctx, bx + 1.5, by + 1.5, bw - 3, bh - 3, Math.max(2, r - 1.5));
      ctx.fillStyle = fillCol;
      ctx.fill();
    }
  }

  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = textCol;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const totalH = fullLines.length * lh;
  dispLines.forEach((ln, idx) => {
    ctx.fillText(ln, cx, cy - totalH / 2 + lh * (idx + 0.5));
  });
  ctx.restore();

  return { x: bx, y: by, w: bw, h: bh };
}

function parseFiboLevels(str) {
  const arr = String(str || '0, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.618')
    .split(/[,\s;]+/).map(Number).filter(n => Number.isFinite(n) && n >= -2 && n <= 5);
  return arr.length ? arr : [0, 0.382, 0.5, 0.618, 0.786, 1];
}

const FIBO_COLORS = {
  0: '#94a3b8',
  0.236: '#f43f5e',
  0.382: '#f59e0b',
  0.5: '#22d3ee',
  0.618: '#c5a46d',
  0.705: '#eab308',
  0.786: '#10b981',
  1: '#94a3b8',
  1.272: '#a855f7',
  1.618: '#ec4899',
};

// Hitung koordinat label (9 posisi: tl, tc, tr, ml, mc, mr, bl, bc, br) relatif terhadap objek gambar
function computeLabelPos(pos, kind, x1, y1, cx, cy, sc) {
  const p = pos || (kind === 'hline' ? 'tr' : kind === 'rect' ? 'tl' : kind === 'fibo' ? 'mr' : 'tc');
  const minX = Math.min(x1, cx), maxX = Math.max(x1, cx), midX = (x1 + cx) / 2;
  const minY = Math.min(y1, cy), maxY = Math.max(y1, cy), midY = (y1 + cy) / 2;
  const h = maxY - minY;
  const vKey = p[0] || 't', hKey = p[1] || 'c';

  let lx = midX, align = 'center';
  if (hKey === 'l') { lx = minX + 6 * sc; align = 'left'; }
  else if (hKey === 'r') { lx = maxX - 6 * sc; align = 'right'; }

  let ly = midY;
  const insideBox = (kind === 'rect' || kind === 'fibo') && h >= 34 * sc;
  if (vKey === 't') ly = insideBox ? (minY + 14 * sc) : (minY - 14 * sc);
  else if (vKey === 'b') ly = insideBox ? (maxY - 14 * sc) : (maxY + 14 * sc);
  else ly = midY;

  return { lx, ly, align };
}

export function drawMapping(ctx, d, t, W, H, selected = false) {
  const sc = Math.max(0.75, Math.min(W, H) / 480);
  const kind = d.kind || 'rect';
  const x1 = (d.x1 ?? 0.2) * W, y1 = (d.y1 ?? 0.3) * H;
  const x2 = (d.x2 ?? 0.75) * W, y2 = (kind === 'hline' ? (d.y1 ?? 0.3) : (d.y2 ?? 0.65)) * H;

  const totalDur = Math.max(0.1, (d.end || 0) - (d.start || 0));
  const inMotion = d.inMotion || (d.motion === false ? 'none' : 'draw');
  const outMotion = d.outMotion != null ? d.outMotion : (d.motion === false ? 'none' : 'fade');
  const inDur = clampVal(d.motionDur ?? 0.85, 0.1, Math.max(0.1, totalDur * 0.75));
  const outDur = clampVal(d.outDur ?? 0.45, 0.1, Math.max(0.1, totalDur * 0.5));
  const elIn = t - (d.start || 0);
  const elOut = (d.end || 0) - t;

  let p = 1, shapeAlpha = 1, shapeScale = 1;
  let curAlpha = 0, isErasing = false;

  // 1. Motion Masuk objek gambar
  if (inMotion === 'draw') {
    const rawIn = elIn / inDur;
    p = easeInOutCubic(clampVal(rawIn, 0, 1));
    if (rawIn >= -0.02 && rawIn <= 1.24) {
      if (rawIn < 0.08) curAlpha = clampVal(rawIn / 0.08, 0, 1);
      else if (rawIn <= 0.96) curAlpha = 1;
      else curAlpha = clampVal(1 - (rawIn - 0.96) / 0.28, 0, 1);
    }
  } else if (inMotion === 'fade') {
    if (elIn < inDur) shapeAlpha *= easeOutCubic(clampVal(elIn / inDur, 0, 1));
  } else if (inMotion === 'pop') {
    if (elIn < inDur) {
      const u = clampVal(elIn / inDur, 0, 1);
      shapeAlpha *= clampVal(u * 2.5, 0, 1);
      shapeScale *= Math.max(0.01, easeOutBack(u));
    }
  }

  // 2. Motion Keluar objek gambar (Fade Out / Didelete Hapus Balik / Pop Out)
  if (outMotion !== 'none' && elOut < outDur) {
    const uOut = clampVal(elOut / outDur, 0, 1);
    const eOut = easeInOutCubic(uOut);
    if (outMotion === 'fade') {
      shapeAlpha *= eOut;
    } else if (outMotion === 'pop') {
      shapeAlpha *= clampVal(uOut * 2.2, 0, 1);
      shapeScale *= Math.max(0.01, eOut);
    } else if (outMotion === 'delete') {
      p = Math.min(p, eOut);
      isErasing = true;
      const eCur = uOut > 0.85 ? (1 - uOut) / 0.15 : (uOut < 0.15 ? uOut / 0.15 : 1);
      curAlpha = Math.max(curAlpha, clampVal(eCur, 0, 1));
      if (uOut < 0.12) shapeAlpha *= uOut / 0.12;
    }
  }

  const cx = x1 + (x2 - x1) * p;
  const cy = y1 + (y2 - y1) * p;

  const col = d.color || '#c5a46d';
  const fillCol = d.fillColor || col;
  const fillAlpha = d.fillAlpha ?? 0.20;
  const lw = Math.max(1.5, (d.lineWidth ?? 2.5) * sc);
  const centerX = (x1 + x2) / 2, centerY = (y1 + y2) / 2;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Garis panduan tipis saat dipilih di preview (memudahkan edit posisi meski di awal/akhir animasi)
  if (selected && (p < 0.99 || shapeAlpha < 0.5) && kind !== 'callout') {
    ctx.save();
    ctx.setLineDash([5 * sc, 4 * sc]);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(1, 1.2 * sc);
    if (kind === 'rect' || kind === 'fibo') ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
    else if (kind === 'circle') {
      ctx.beginPath();
      ctx.ellipse(centerX, centerY, Math.max(2, Math.abs(x2 - x1) / 2), Math.max(2, Math.abs(y2 - y1) / 2), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.restore();
  }

  let anchorX = centerX, anchorY = centerY;

  if (shapeAlpha > 0.01 && shapeScale > 0.01 && kind !== 'callout') {
    ctx.save();
    ctx.globalAlpha *= shapeAlpha;
    if (Math.abs(shapeScale - 1) > 0.001) {
      ctx.translate(centerX, centerY);
      ctx.scale(shapeScale, shapeScale);
      ctx.translate(-centerX, -centerY);
    }

    if (kind === 'rect') {
      const rx = Math.min(x1, cx), ry = Math.min(y1, cy);
      const rw = Math.abs(cx - x1), rh = Math.abs(cy - y1);
      if (rw > 0.5 && rh > 0.5) {
        ctx.fillStyle = hexToRgba(fillCol, fillAlpha);
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        if (d.dashed) ctx.setLineDash([8 * sc, 5 * sc]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);
      }
      if (d.label && p > 0.3) {
        ctx.save();
        ctx.globalAlpha *= clampVal((p - 0.3) / 0.35, 0, 1);
        const lp = computeLabelPos(d.labelPos, kind, x1, y1, cx, cy, sc);
        drawBadgePill(ctx, d.label, lp.lx, lp.ly, hexToRgba(col, 0.92), '#09090b', sc, lp.align);
        ctx.restore();
      }
      anchorX = centerX; anchorY = Math.min(y1, y2);
    } else if (kind === 'trend' || kind === 'hline' || kind === 'arrow') {
      if (Math.hypot(cx - x1, cy - y1) > 0.5) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        if (d.dashed) ctx.setLineDash([9 * sc, 6 * sc]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(cx, cy);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(x1, y1, Math.max(2.5, lw * 1.15), 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();

        if (kind === 'arrow') {
          const ang = Math.atan2(cy - y1, cx - x1);
          const hl = Math.max(10 * sc, lw * 4.5);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx - hl * Math.cos(ang - 0.45), cy - hl * Math.sin(ang - 0.45));
          ctx.lineTo(cx - hl * Math.cos(ang + 0.45), cy - hl * Math.sin(ang + 0.45));
          ctx.closePath();
          ctx.fillStyle = col;
          ctx.fill();
        } else if (p > 0.95) {
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(2.5, lw * 1.15), 0, Math.PI * 2);
          ctx.fillStyle = col;
          ctx.fill();
        }
      }
      if (d.label && p > 0.35) {
        ctx.save();
        ctx.globalAlpha *= clampVal((p - 0.35) / 0.35, 0, 1);
        const lp = computeLabelPos(d.labelPos, kind, x1, y1, cx, cy, sc);
        drawBadgePill(ctx, d.label, lp.lx, lp.ly, hexToRgba(col, 0.94), '#09090b', sc, lp.align);
        ctx.restore();
      }
      anchorX = centerX; anchorY = centerY;
    } else if (kind === 'circle') {
      const ecx = (x1 + cx) / 2, ecy = (y1 + cy) / 2;
      const rx = Math.abs(cx - x1) / 2, ry = Math.abs(cy - y1) / 2;
      if (rx > 1 && ry > 1) {
        ctx.beginPath();
        ctx.ellipse(ecx, ecy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = hexToRgba(fillCol, fillAlpha);
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        if (d.dashed) ctx.setLineDash([8 * sc, 5 * sc]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (d.label && p > 0.4) {
        ctx.save();
        ctx.globalAlpha *= clampVal((p - 0.4) / 0.35, 0, 1);
        const lp = computeLabelPos(d.labelPos, kind, x1, y1, cx, cy, sc);
        drawBadgePill(ctx, d.label, lp.lx, lp.ly, hexToRgba(col, 0.94), '#09090b', sc, lp.align);
        ctx.restore();
      }
      anchorX = centerX; anchorY = Math.min(y1, y2);
    } else if (kind === 'fibo') {
      const left = Math.min(x1, cx), right = Math.max(x1, cx);
      const spanW = right - left;
      const levels = parseFiboLevels(d.fiboLevels);
      const inv = !!d.fiboInvert;
      const yOf = lv => inv ? (y1 + (cy - y1) * lv) : (cy + (y1 - cy) * lv);

      if (spanW > 2 || Math.abs(cy - y1) > 2) {
        if (d.fiboZone !== false) {
          const ya = yOf(0.5), yb = yOf(0.618), yc = yOf(0.786);
          ctx.fillStyle = hexToRgba(fillCol || '#c5a46d', Math.min(0.45, fillAlpha + 0.04));
          ctx.fillRect(left, Math.min(ya, yb), spanW, Math.abs(yb - ya));
          ctx.fillStyle = hexToRgba(fillCol || '#c5a46d', Math.max(0.06, fillAlpha * 0.65));
          ctx.fillRect(left, Math.min(yb, yc), spanW, Math.abs(yc - yb));
        }

        ctx.save();
        ctx.setLineDash([5 * sc, 5 * sc]);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = Math.max(1, 1.3 * sc);
        ctx.beginPath();
        ctx.moveTo(x1, y1); ctx.lineTo(cx, cy);
        ctx.stroke();
        ctx.restore();

        const fs = Math.max(9, Math.round(10.5 * sc));
        ctx.font = `700 ${fs}px ${FONTS.mono}`;
        ctx.textBaseline = 'bottom';

        for (const lv of levels) {
          const ly = yOf(lv);
          if (ly < -40 || ly > H + 40) continue;
          const lCol = FIBO_COLORS[lv] || col;
          const isKey = lv === 0.618 || lv === 0.5 || lv === 0.786;
          ctx.strokeStyle = lCol;
          ctx.lineWidth = isKey ? Math.max(1.6, lw * 0.9) : Math.max(1, lw * 0.62);
          ctx.beginPath();
          ctx.moveTo(left, ly);
          ctx.lineTo(right, ly);
          ctx.stroke();

          if (spanW > 24) {
            const txt = String(lv);
            ctx.fillStyle = 'rgba(9,9,11,0.68)';
            const tw = ctx.measureText(txt).width;
            ctx.fillRect(left + 3 * sc, ly - fs - 2, tw + 6, fs + 2);
            ctx.fillStyle = lCol;
            ctx.textAlign = 'left';
            ctx.fillText(txt, left + 6 * sc, ly - 1);
          }
        }

        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x1, y1, 3.5 * sc, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx, cy, 3.5 * sc, 0, Math.PI * 2); ctx.fill();
      }
      if (d.label && p > 0.4) {
        const lp = computeLabelPos(d.labelPos, kind, x1, y1, cx, cy, sc);
        drawBadgePill(ctx, d.label, lp.lx, lp.ly, hexToRgba(col, 0.94), '#09090b', sc, lp.align);
      }
      anchorX = centerX; anchorY = yOf(0.618);
    }
    ctx.restore();
  } else if (kind === 'callout') {
    anchorX = x1; anchorY = y1;
  }

  // 3. Bubble Chat / Awan dengan Animasi Masuk & Keluar penuh
  let noteBox = null;
  const noteTxt = String(d.note || (kind === 'callout' ? d.label : '') || '').trim();
  if (noteTxt) {
    const nx = (kind === 'callout' ? (d.x2 ?? 0.5) : (d.noteX ?? clampVal((d.x1 + d.x2) / 2, 0.18, 0.82))) * W;
    const ny = (kind === 'callout' ? (d.y2 ?? 0.25) : (d.noteY ?? clampVal(Math.min(d.y1, d.y2) - 0.12, 0.12, 0.88))) * H;
    const nIn = d.noteAnimIn || (inMotion === 'none' ? 'none' : 'pop');
    const nOut = d.noteAnimOut != null ? d.noteAnimOut : (outMotion === 'none' ? 'none' : (outMotion === 'delete' ? 'delete' : 'fade'));
    const nDur = clampVal(d.noteAnimDur ?? 0.38, 0.1, Math.max(0.1, totalDur * 0.45));
    const nStart = (kind === 'callout' || inMotion !== 'draw') ? (d.start || 0) : ((d.start || 0) + inDur * 0.68);
    const nAnim = computeBoxAnim(noteTxt, t, nStart, d.end || (nStart + 1), nIn, nOut, nDur, W, H);
    noteBox = drawCalloutBox(
      ctx, noteTxt, nAnim.dispText, nx, ny, anchorX, anchorY,
      d.noteStyle || 'bubble', d.noteBg, d.noteColor, col, d.noteSize || 3.4, nAnim, W, H
    );
  }

  // 4. Kursor Auto-Motion (Menyeret saat Masuk / Menghapus Balik saat Delete Keluar)
  if (curAlpha > 0.01 && kind !== 'callout') {
    drawMotionCursor(ctx, cx, cy, d.cursor || 'finger', sc, curAlpha, isErasing || (elIn / inDur) < 0.98, col, isErasing);
  }

  // 5. Handle Edit (hanya di pratinjau saat dipilih)
  if (selected) {
    const drawH = (hx, hy, c) => {
      ctx.save();
      ctx.beginPath(); ctx.arc(hx, hy, 6.5 * sc, 0, Math.PI * 2);
      ctx.fillStyle = c || '#10b981'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.restore();
    };
    drawH(x1, y1, '#22d3ee');
    drawH(x2, y2, '#10b981');
    if (noteBox && kind !== 'callout') {
      drawH(noteBox.x + noteBox.w / 2, noteBox.y + noteBox.h / 2, '#f59e0b');
    }
  }

  ctx.restore();

  const pad = Math.max(14, 16 * sc);
  const bx = Math.min(x1, x2) - pad, by = Math.min(y1, y2) - pad;
  const bw = Math.abs(x2 - x1) + pad * 2, bh = Math.abs(y2 - y1) + pad * 2;
  return {
    box: { x: bx, y: by, w: bw, h: bh },
    p1: { x: x1, y: y1 },
    p2: { x: x2, y: y2 },
    noteBox,
  };
}

/* ---------------- teks (dukungan align kiri/tengah/kanan + animasi masuk & keluar) ---------------- */
export function textMetrics(ctx, t, W, H, overrideText = null) {
  const px = Math.max(8, (t.size / 100) * H);
  ctx.font = `${t.bold ? 700 : 500} ${px}px ${FONTS[t.font] || FONTS.sans}`;
  const lines = String(overrideText ?? t.text ?? '').split('\n');
  const lh = px * 1.25;
  let w = 0; for (const ln of lines) w = Math.max(w, ctx.measureText(ln).width);
  const pad = px * 0.35, h = lines.length * lh;
  const align = t.align || 'center';
  const ax = t.x * W, cy = t.y * H;
  const cx = align === 'left' ? ax + w / 2 : (align === 'right' ? ax - w / 2 : ax);
  const boxX = align === 'left' ? ax - pad : (align === 'right' ? ax - w - pad : ax - w / 2 - pad);
  return { px, lines, lh, pad, ax, cx, cy, w, h, align, box: { x: boxX, y: cy - h / 2 - pad / 2, w: w + pad * 2, h: h + pad } };
}

export function drawText(ctx, t, W, H, curTime = null) {
  const fullM = textMetrics(ctx, t, W, H);
  const anim = computeBoxAnim(t.text, curTime, t.start, t.end, t.animIn || 'none', t.animOut || 'none', t.animDur ?? 0.35, W, H);
  if (anim.alpha <= 0.01 || anim.scale <= 0.01) return fullM.box;

  const dispLines = String(anim.dispText || '').split('\n');
  ctx.save();
  ctx.globalAlpha *= anim.alpha;
  ctx.translate(fullM.cx + anim.dx, fullM.cy + anim.dy);
  ctx.scale(anim.scale, anim.scale);
  ctx.translate(-fullM.cx, -fullM.cy);

  ctx.font = `${t.bold ? 700 : 500} ${fullM.px}px ${FONTS[t.font] || FONTS.sans}`;
  ctx.textAlign = fullM.align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  if (t.bg) {
    ctx.fillStyle = t.bgColor || 'rgba(0,0,0,.6)';
    const b = fullM.box, r = fullM.px * 0.25;
    roundRectPath(ctx, b.x, b.y, b.w, b.h, r);
    ctx.fill();
  }
  dispLines.forEach((ln, i) => {
    const y = fullM.cy - fullM.h / 2 + fullM.lh * (i + 0.5);
    if (!t.bg) { ctx.lineWidth = fullM.px / 7; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(ln, fullM.ax, y); }
    ctx.fillStyle = t.color || '#fff';
    ctx.fillText(ln, fullM.ax, y);
  });
  ctx.restore();
  return fullM.box;
}

/* ---------------- sumber media (satu Input per media; aman untuk solid & gambar) ---------------- */
export function createPool(media, W = 1280, H = 720) {
  const inputs = new Map();
  const get = mid => {
    if (!mid) return null;
    if (!inputs.has(mid)) {
      const m = media.get(mid);
      if (!m) throw new Error('Media hilang: ' + mid);
      if (m.kind === 'image') {
        inputs.set(mid, { isImage: true, input: null, vt: null, at: null, vsink: null });
      } else {
        inputs.set(mid, {
          isImage: false,
          input: new Input({ source: new BlobSource(m.blob), formats: ALL_FORMATS }),
          vt: undefined,
          at: undefined,
          vsink: null,
        });
      }
    }
    return inputs.get(mid);
  };
  return {
    async videoSink(mid) {
      const e = get(mid);
      if (!e || e.isImage) return null;
      if (e.vt === undefined) e.vt = await e.input.getPrimaryVideoTrack();
      if (!e.vt) return null;
      if (!e.vsink) e.vsink = new CanvasSink(e.vt, { width: Math.max(2, Math.min(e.vt.displayWidth, Math.round(Math.max(W, H) * 1.5))) });
      return e.vsink;
    },
    async audioSink(mid) {
      const e = get(mid);
      if (!e || e.isImage) return null;
      if (e.at === undefined) e.at = await e.input.getPrimaryAudioTrack();
      return e.at ? new AudioBufferSink(e.at) : null;
    },
    dispose() { for (const e of inputs.values()) { try { e.input?.dispose?.(); } catch { /* abaikan */ } } inputs.clear(); },
  };
}

/* ---------------- mixing audio ---------------- */
export function audioSources(p) {
  const out = [];
  for (const L of videoLayout(p)) {
    const c = L.clip;
    if (!c.solid && c.mid && !c.mute && (c.vol ?? 1) > 0) {
      out.push({ mid: c.mid, tl: L.start, in: c.in, out: c.out, vol: c.vol ?? 1, sp: c.speed || 1 });
    }
  }
  for (const c of p.a) {
    if (c.mid && (c.vol ?? 1) > 0) {
      out.push({ mid: c.mid, tl: c.start, in: c.in, out: c.out, vol: c.vol ?? 1, sp: c.speed || 1 });
    }
  }
  return out;
}
export async function mixRange(sources, getSink, c0, c1, sr, ch) {
  const octx = new OfflineAudioContext(ch, Math.max(1, Math.round((c1 - c0) * sr)), sr);
  for (const s of sources) {
    if (!s.mid) continue;
    const len = (s.out - s.in) / s.sp, a0 = Math.max(c0, s.tl), a1 = Math.min(c1, s.tl + len);
    if (a1 <= a0) continue;
    const sink = await getSink(s.mid); if (!sink) continue;
    for await (const wb of sink.buffers(s.in + (a0 - s.tl) * s.sp, s.in + (a1 - s.tl) * s.sp)) {
      let when = s.tl + (wb.timestamp - s.in) / s.sp, off = 0, l = wb.buffer.duration;
      if (when < a0) { off = (a0 - when) * s.sp; when = a0; l -= off; }
      if (when + l / s.sp > a1) l = (a1 - when) * s.sp;
      if (l <= 0) continue;
      const node = octx.createBufferSource(), g = octx.createGain();
      node.buffer = wb.buffer; node.playbackRate.value = s.sp; g.gain.value = s.vol;
      node.connect(g); g.connect(octx.destination);
      node.start(when - c0, off, l);
    }
  }
  return octx.startRendering();
}
export async function mixMono16k(sources, pool, c0, c1, onProgress, signal) {
  const SR16 = 16000, total = Math.max(1, Math.round((c1 - c0) * SR16)), out = new Float32Array(total);
  let pos = 0;
  for (let t = c0; t < c1 - 1e-9; t += 30) {
    if (signal && signal.aborted) throw new DOMException('Dibatalkan', 'AbortError');
    const e = Math.min(c1, t + 30);
    const buf = await mixRange(sources, mid => pool.audioSink(mid), t, e, SR16, 1);
    const d = buf.getChannelData(0);
    out.set(d.subarray(0, Math.min(d.length, total - pos)), pos); pos += d.length;
    if (onProgress) onProgress((e - c0) / (c1 - c0));
  }
  return out;
}

/* ---------------- AI AUTO-CLIP: EKSTRAKSI AUDIO STREAMING 30–60 MENIT ---------------- */
export function encodeWavMono16(pcm, sampleRate = 16000) {
  const len = pcm.length;
  const buf = new ArrayBuffer(44 + len * 2);
  const v = new DataView(buf);
  const ws = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); ws(8, 'WAVE');
  ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  ws(36, 'data'); v.setUint32(40, len * 2, true);
  let off = 44;
  for (let i = 0; i < len; i++, off += 2) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

async function encodeOpusWebmChunk(pcm, sampleRate, codec) {
  const output = new Output({ format: new WebMOutputFormat(), target: new BufferTarget() });
  const asrc = new AudioBufferSource({ codec, quality: QUALITY_LOW });
  output.addAudioTrack(asrc);
  await output.start();
  const step = sampleRate * 10;
  for (let off = 0; off < pcm.length; off += step) {
    const slice = pcm.subarray(off, Math.min(pcm.length, off + step));
    const ab = new AudioBuffer({ length: slice.length, numberOfChannels: 1, sampleRate });
    ab.copyToChannel(slice, 0);
    await asrc.add(ab);
  }
  asrc.close();
  await output.finalize();
  return new Blob([output.target.buffer], { type: 'audio/webm' });
}

export async function extractAudioChunksForAI(blob, opts = {}, onProgress = () => {}, signal) {
  const abort = () => { if (signal && signal.aborted) throw new DOMException('Dibatalkan', 'AbortError'); };
  const SR16 = 16000;

  let opusCodec = null;
  if (opts.preferOpus !== false) {
    try { opusCodec = await getFirstEncodableAudioCodec(['opus'], { numberOfChannels: 1, sampleRate: SR16 }); } catch { opusCodec = null; }
  }
  const chunkSec = opts.chunkSec || (opusCodec ? 300 : 100);
  const chunkCap = Math.round(chunkSec * SR16);

  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
  try {
    const at = await input.getPrimaryAudioTrack();
    if (!at) throw new Error('File video ini tidak memiliki track audio');
    const duration = (await input.computeDuration()) || 0;
    const from = Math.max(0, +opts.from || 0);
    const to = +opts.to > 0 ? Math.min(+opts.to, duration || +opts.to) : (duration || Infinity);
    if (to - from < 1) throw new Error('Rentang analisis terlalu pendek');

    const binCount = Math.max(1, Math.ceil(to) + 10);
    const secSq = new Float64Array(binCount), secCnt = new Uint32Array(binCount);

    const buf = new Float32Array(chunkCap);
    let pos = 0;
    let chunkStartIdx = Math.round(from * SR16);
    let gIdx = chunkStartIdx;
    const endIdxMax = Number.isFinite(to) ? Math.round(to * SR16) : Infinity;
    const chunks = [];
    let chunkNo = 0;

    const quietCut = (n) => {
      const win = Math.round(0.05 * SR16), span = Math.min(n - win, Math.round(12 * SR16));
      if (span < win * 4) return n;
      let best = n, bestE = Infinity;
      for (let a = n - span; a + win <= n; a += win) {
        let s = 0; for (let i = a; i < a + win; i++) s += Math.abs(buf[i]);
        if (s < bestE) { bestE = s; best = a + (win >> 1); }
      }
      return best;
    };
    const rmsOf = (arr) => { let s = 0, c = 0; for (let i = 0; i < arr.length; i += 8) { s += arr[i] * arr[i]; c++; } return c ? Math.sqrt(s / c) : 0; };

    const flush = async (final) => {
      if (pos <= 0) return;
      let cut = final ? pos : quietCut(pos);
      if (cut < SR16 * 0.25) cut = pos;
      const slice = buf.slice(0, cut);
      const start = chunkStartIdx / SR16, end = (chunkStartIdx + cut) / SR16, rms = rmsOf(slice);
      if (slice.length >= SR16 * 0.25) {
        let outBlob = null, ext = 'wav', mime = 'audio/wav';
        if (opusCodec) {
          try { outBlob = await encodeOpusWebmChunk(slice, SR16, opusCodec); ext = 'webm'; mime = 'audio/webm'; }
          catch { opusCodec = null; outBlob = null; }
        }
        if (!outBlob) {
          const maxWav = 110 * SR16;
          for (let off = 0; off < slice.length; off += maxWav) {
            const sub = slice.subarray(off, Math.min(slice.length, off + maxWav)), wb = encodeWavMono16(sub, SR16);
            chunks.push({ index: chunkNo++, start: start + off / SR16, end: start + (off + sub.length) / SR16, blob: wb, ext: 'wav', mime: 'audio/wav', size: wb.size, rms: rmsOf(sub), silent: rmsOf(sub) < 0.0015 });
          }
        } else {
          chunks.push({ index: chunkNo++, start, end, blob: outBlob, ext, mime, size: outBlob.size, rms, silent: rms < 0.0015 });
        }
      }
      const rem = pos - cut;
      if (rem > 0) buf.copyWithin(0, cut, pos);
      pos = Math.max(0, rem);
      chunkStartIdx += cut;
    };
    const put = async (v, k) => {
      buf[pos++] = v;
      const sb = Math.floor(k / SR16);
      if (sb >= 0 && sb < binCount) { secSq[sb] += v * v; secCnt[sb]++; }
      if (pos >= chunkCap) await flush(false);
    };

    let lastEnd = 0, lastProg = 0;
    for await (const wb of new AudioBufferSink(at).buffers()) {
      abort();
      const ab = wb.buffer, srcSR = ab.sampleRate, nCh = ab.numberOfChannels, inLen = ab.length;
      const tBase = typeof wb.timestamp === 'number' && isFinite(wb.timestamp) ? wb.timestamp : lastEnd;
      lastEnd = tBase + ab.duration;
      if (lastEnd <= from) continue;
      if (tBase >= to) break;

      const mono = new Float32Array(inLen);
      for (let c = 0; c < nCh; c++) { const d = ab.getChannelData(c); for (let i = 0; i < inLen; i++) mono[i] += d[i]; }
      if (nCh > 1) for (let i = 0; i < inLen; i++) mono[i] /= nCh;

      let startIdx = Math.round(tBase * SR16), endIdx = Math.min(Math.round(lastEnd * SR16), endIdxMax);
      if (startIdx < gIdx) startIdx = gIdx;
      if (endIdx <= startIdx) continue;
      while (gIdx < startIdx) { await put(0, gIdx); gIdx++; }

      const ratio = srcSR / SR16;
      for (let k = startIdx; k < endIdx; k++) {
        const p0 = (k / SR16 - tBase) * srcSR, a = Math.max(0, Math.floor(p0)), b = Math.min(inLen, Math.max(a + 1, Math.ceil(p0 + ratio)));
        let s = 0; for (let j = a; j < b; j++) s += mono[j];
        await put(s / (b - a), k);
      }
      gIdx = endIdx;

      if (Number.isFinite(to)) {
        const p = Math.min(0.96, (lastEnd - from) / Math.max(1, to - from));
        if (p - lastProg >= 0.02) { lastProg = p; onProgress(p, `Ekstrak audio & analisa energi (${Math.round(p * 100)}%)`); }
      }
    }
    await flush(true);
    while (pos > 0) await flush(true);

    const t0 = Math.floor(from), t1 = Math.ceil(Number.isFinite(to) ? to : (chunks.length ? chunks[chunks.length - 1].end : from));
    const rmsArr = new Float32Array(Math.max(1, t1));
    for (let s = t0; s < t1 && s < binCount; s++) rmsArr[s] = secCnt[s] ? Math.sqrt(secSq[s] / secCnt[s]) : 0;
    const sorted = Array.from(rmsArr).filter(v => v > 0.001).sort((a, b) => a - b);
    const p50 = sorted[Math.floor(sorted.length * 0.5)] || 0.01;
    const p95 = sorted[Math.floor(sorted.length * 0.95)] || Math.max(p50 * 2, 0.05);
    const hype = [], topHypeTimes = [];
    for (let s = 0; s < rmsArr.length; s++) {
      const score = Math.round(clampVal((rmsArr[s] - p50 * 0.5) / Math.max(1e-4, p95 - p50 * 0.5), 0, 1) * 100);
      hype.push({ t: s, rms: rmsArr[s], score });
      if (s >= t0 && score >= 78) topHypeTimes.push({ t: s, score });
    }
    onProgress(1, 'Audio siap dianalisa AI');
    return { duration: duration || t1, from, to: Number.isFinite(to) ? to : t1, chunks, hype, topHypeTimes };
  } finally {
    try { input.dispose?.(); } catch { /* abaikan */ }
  }
}

/* ---------------- PENYELARAS WAKTU KATA ↔ AUDIO ---------------- */
export function refineWordTimes(words, pcm, sr = 16000, opts = {}) {
  const out = words.map(w => ({ ...w })), n = out.length;
  if (!n || !pcm || pcm.length < sr) return { words: out, offset: 0, gain: 0 };
  const hop = Math.round(sr * 0.01), nF = Math.floor(pcm.length / hop), env = new Float32Array(nF);
  for (let i = 0; i < nF; i++) { let s = 0; for (let j = i * hop, k = j + hop; j < k; j++) s += pcm[j] * pcm[j]; env[i] = Math.sqrt(s / hop); }
  const es = new Float32Array(nF);
  for (let i = 0; i < nF; i++) { let s = 0, c = 0; for (let k = -1; k <= 1; k++) { const x = i + k; if (x >= 0 && x < nF) { s += env[x]; c++; } } es[i] = s / c; }
  const sorted = Array.from(es).sort((a, b) => a - b);
  const floor = sorted[Math.floor(nF * 0.15)] || 0, top = sorted[Math.floor(nF * 0.95)] || 0;
  const thr = Math.max(0.004, floor * 2.2, top * 0.06);
  const M = new Uint8Array(nF); for (let i = 0; i < nF; i++) M[i] = es[i] >= thr ? 1 : 0;

  const maxLag = Math.round((opts.maxShift ?? 2.0) * 100);
  const A = new Uint8Array(nF);
  for (const w of out) { const a = Math.max(0, Math.round(w.start * 100)), b = Math.min(nF, Math.round(w.end * 100)); for (let i = a; i < b; i++) A[i] = 1; }
  let sA = 0, sM = 0; for (let i = 0; i < nF; i++) { sA += A[i]; sM += M[i]; }
  const mA = sA / nF, mM = sM / nF;
  const corr = (d) => { let c = 0; for (let i = 0; i < nF; i++) { const j = i - d; if (j < 0 || j >= nF) continue; c += (A[j] - mA) * (M[i] - mM); } return c; };
  const c0 = corr(0); let bestD = 0, bestC = c0;
  for (let d = -maxLag; d <= maxLag; d += 2) { const c = corr(d); if (c > bestC) { bestC = c; bestD = d; } }
  for (let d = bestD - 1; d <= bestD + 1; d++) { const c = corr(d); if (c > bestC) { bestC = c; bestD = d; } }
  const norm = Math.max(1e-9, nF * Math.sqrt(Math.max(1e-9, mA * (1 - mA)) * Math.max(1e-9, mM * (1 - mM))));
  const gain = (bestC - c0) / norm;
  const offset = (bestD !== 0 && gain > (Math.abs(bestD) >= 30 ? 0.1 : 0.03)) ? bestD / 100 : 0;
  if (offset) for (const w of out) { w.start += offset; w.end += offset; }

  const fr = t => Math.max(0, Math.min(nF - 1, Math.round(t * 100)));
  const minD = 0.06;
  for (let i = 0; i < n - 1; i++) {
    const a = out[i], b = out[i + 1], gap = b.start - a.end;
    if (gap < 0.2) {
      const mid = (a.end + b.start) / 2, lo = fr(mid - 0.1), hi = fr(mid + 0.1);
      let mi = lo, mv = Infinity, ref = 0;
      for (let k = lo; k <= hi; k++) { if (es[k] < mv) { mv = es[k]; mi = k; } if (es[k] > ref) ref = es[k]; }
      const t = (mv < ref * 0.8) ? (mi + 0.5) / 100 : mid;
      const tt = Math.min(Math.max(t, a.start + minD), b.end - minD);
      a.end = tt; b.start = tt;
    } else {
      const lo = fr(a.end - 0.25), hi = fr(a.end + 0.25);
      let last = -1; for (let k = lo; k <= hi; k++) if (M[k]) last = k;
      if (last >= 0 && last + 3 < nF && !M[Math.min(nF - 1, last + 3)]) a.end = Math.max(a.start + minD, Math.min((last + 3) / 100, b.start));
      const lo2 = fr(b.start - 0.25), hi2 = fr(b.start + 0.25);
      let first = -1; for (let k = lo2; k <= hi2; k++) if (M[k] && (k < 3 || !M[k - 3])) { first = k; break; }
      if (first >= 0) b.start = Math.min(Math.max((first - 1) / 100, a.end), b.end - minD);
    }
  }
  {
    const f = out[0], lo = fr(f.start - 0.25), hi = fr(f.start + 0.25);
    for (let k = lo; k <= hi; k++) if (M[k] && (k < 3 || !M[k - 3])) { f.start = Math.min(Math.max((k - 1) / 100, 0), f.end - minD); break; }
    const l = out[n - 1], lo2 = fr(l.end - 0.25), hi2 = fr(l.end + 0.25); let last = -1;
    for (let k = lo2; k <= hi2; k++) if (M[k]) last = k;
    if (last >= 0 && last + 3 < nF && !M[Math.min(nF - 1, last + 3)]) l.end = Math.max(l.start + minD, (last + 3) / 100);
  }
  for (let i = 0; i < n; i++) {
    const w = out[i];
    if (i > 0 && w.start < out[i - 1].end) { const m = (w.start + out[i - 1].end) / 2; out[i - 1].end = Math.max(out[i - 1].start + 0.03, m); w.start = out[i - 1].end; }
    if (w.end < w.start + 0.04) w.end = w.start + 0.04;
    w.start = +w.start.toFixed(3); w.end = +w.end.toFixed(3);
  }
  return { words: out, offset, gain };
}

/* ---------------- AI AUTO-REFRAME: SAMPLING FRAME & PELACAKAN WAJAH ---------------- */
export async function sampleMediaFrames(blob, timestamps, maxWidth = 480, signal) {
  const abort = () => { if (signal && signal.aborted) throw new DOMException('Dibatalkan', 'AbortError'); };
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
  try {
    const vt = await input.getPrimaryVideoTrack();
    if (!vt) throw new Error('Video tidak ditemukan');
    const srcW = vt.displayWidth, srcH = vt.displayHeight;
    const w = Math.max(64, Math.min(srcW, maxWidth));
    const sink = new CanvasSink(vt, { width: w });
    const frames = [];
    let i = 0;
    for await (const wc of sink.canvasesAtTimestamps(timestamps)) {
      abort();
      if (wc && wc.canvas) {
        const c = makeCanvas(wc.canvas.width, wc.canvas.height);
        c.getContext('2d').drawImage(wc.canvas, 0, 0);
        frames.push({ t: timestamps[i], canvas: c, w: c.width, h: c.height });
      }
      i++;
    }
    return { srcW, srcH, frames };
  } finally {
    try { input.dispose?.(); } catch { /* abaikan */ }
  }
}

export function buildSplitLayoutFromFaces(faces, opts = {}) {
  const topRatio = clampVal(opts.topRatio ?? 0.38, 0.22, 0.6);
  const fallback = SPLIT_PRESETS[opts.fallback || 'bottom-right'] || SPLIT_PRESETS['bottom-right'];
  if (!Array.isArray(faces) || !faces.length) {
    return { topRatio, swap: false, divider: '#09090b', cam: { ...fallback.cam }, game: { ...fallback.game }, detected: false };
  }

  const med = arr => { const s = arr.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  const fx = med(faces.map(f => f.x + f.w / 2));
  const fy = med(faces.map(f => f.y + f.h / 2));
  const fw = med(faces.map(f => f.w));
  const fh = med(faces.map(f => f.h));

  const camW = clampVal(Math.max(fw * 2.8, 0.22), 0.18, 0.42);
  const camH = clampVal(Math.max(fh * 2.6, 0.28), 0.22, 0.48);
  const camX = clampVal(fx - camW / 2, 0, 1 - camW);
  const camY = clampVal(fy - camH * 0.44, 0, 1 - camH);

  let gameX = 0.14, gameW = 0.72;
  if (fx < 0.32) { gameX = 0.20; gameW = 0.78; }
  else if (fx > 0.68) { gameX = 0.02; gameW = 0.78; }

  return {
    topRatio,
    swap: false,
    divider: '#09090b',
    cam: { x: +camX.toFixed(4), y: +camY.toFixed(4), w: +camW.toFixed(4), h: +camH.toFixed(4) },
    game: { x: gameX, y: 0, w: gameW, h: 1 },
    detected: true,
  };
}

export function buildPodcastTrack(samples, opts = {}) {
  const srcAsp = opts.srcAsp || (16 / 9);
  const dstAsp = opts.dstAsp || (9 / 16);
  const zoom = opts.zoom || 1.05;
  const minHoldSec = opts.minHoldSec ?? 1.4;
  const widthRatio = Math.max(1, (srcAsp / dstAsp) * zoom);
  const maxOx = Math.max(0, (widthRatio - 1) / 2);

  const cxToOx = cx => clampVal((0.5 - cx) * widthRatio, -maxOx, maxOx);

  const raw = [];
  let lastCx = 0.5;
  for (const s of samples || []) {
    const fs = s.faces || [];
    let targetCx = lastCx;
    if (fs.length === 1) targetCx = fs[0].x + fs[0].w / 2;
    else if (fs.length >= 2) {
      const best = fs.slice().sort((a, b) => (b.w * b.h) - (a.w * a.h))[0];
      targetCx = best.x + best.w / 2;
    }
    let snappedCx = targetCx;
    if (opts.zoneSnap !== false) {
      if (targetCx < 0.36) snappedCx = Math.max(0.22, targetCx);
      else if (targetCx > 0.64) snappedCx = Math.min(0.78, targetCx);
      else snappedCx = 0.5;
    }
    lastCx = snappedCx;
    raw.push({ t: s.t, ox: +cxToOx(snappedCx).toFixed(4), oy: 0, zoom });
  }

  if (!raw.length) return [{ t: 0, ox: 0, oy: 0, zoom: 1 }];

  const track = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    const prev = track[track.length - 1];
    const cur = raw[i];
    if (Math.abs(cur.ox - prev.ox) >= 0.14 && (cur.t - prev.t) >= minHoldSec) track.push(cur);
  }
  return track;
}

/* ---------------- AI AUTO-CLIP: SCORER LOKAL / FALLBACK ---------------- */
const HOOK_REGEX = /\b(rahasia|jangan pernah|ternyata|kesalahan|kenapa|fakta|parah|gila|gokil|sebenernya|sebenarnya|masalahnya|jujur|percaya|bongkar|bahaya|untung|rugi|cuan|loss|gagal|sukses|tips|cara|secret|mistake|never|truth|insane|crazy|wait|listen|honestly|reason|why)\b/i;

export function findLocalViralCandidates(segments, hypeData = [], opts = {}) {
  const minDur = opts.minDur || 35;
  const maxDur = opts.maxDur || 65;
  const maxClips = opts.maxClips || 5;
  if (!Array.isArray(segments) || !segments.length) return [];

  const hypeMap = new Map();
  for (const h of hypeData) hypeMap.set(Math.floor(h.t), h.score || 0);

  const cands = [];
  for (let i = 0; i < segments.length; i++) {
    const start = segments[i].start;
    let text = '', hookText = '';
    for (let j = i; j < segments.length; j++) {
      const seg = segments[j];
      const d = seg.end - start;
      text += (text ? ' ' : '') + String(seg.text || '').trim();
      if (seg.start - start <= 6) hookText += (hookText ? ' ' : '') + String(seg.text || '').trim();
      if (d < minDur) continue;
      if (d > maxDur) break;

      const words = text.split(/\s+/).filter(Boolean);
      const wps = words.length / Math.max(1, d);
      const hasHook = HOOK_REGEX.test(hookText);
      const hasQuestion = /\?/.test(hookText);
      const cleanEnd = /[.!?]$/.test(String(seg.text || '').trim());

      let hypePeak = 0, hypeSum = 0, hypeN = 0;
      for (let s = Math.floor(start); s <= Math.ceil(seg.end); s++) {
        const hs = hypeMap.get(s) || 0;
        if (hs > hypePeak) hypePeak = hs;
        hypeSum += hs; hypeN++;
      }
      const hypeAvg = hypeN ? hypeSum / hypeN : 0;

      let score = 50;
      if (hasHook) score += 16;
      if (hasQuestion) score += 7;
      if (cleanEnd) score += 6;
      if (wps >= 1.8 && wps <= 3.8) score += 10;
      score += Math.round(hypePeak * 0.14 + hypeAvg * 0.08);
      score = clampVal(score, 40, 98);

      const titleRaw = hookText.replace(/\s+/g, ' ').trim().slice(0, 64);
      const reasons = [];
      if (hasHook) reasons.push('Hook kuat di 5 detik awal');
      if (hypePeak >= 75) reasons.push('Ada puncak reaksi/energi audio tinggi');
      if (wps >= 2.0) reasons.push('Tempo pembahasan padat tanpa jeda kosong');
      if (!reasons.length) reasons.push('Segmen padat dengan alur kalimat utuh');

      cands.push({
        id: 'loc_' + i + '_' + j,
        title: titleRaw + (titleRaw.length >= 64 ? '…' : ''),
        start: +start.toFixed(2),
        end: +seg.end.toFixed(2),
        duration: +(seg.end - start).toFixed(1),
        viral_score: score,
        hook: hookText.slice(0, 120),
        reason: reasons.join(' · '),
        segments: segments.slice(i, j + 1),
      });
      if (cleanEnd && d >= 45) break;
    }
  }

  cands.sort((a, b) => b.viral_score - a.viral_score);
  const picked = [];
  for (const c of cands) {
    if (picked.length >= maxClips) break;
    const overlap = picked.some(p => Math.min(p.end, c.end) - Math.max(p.start, c.start) > 8);
    if (!overlap) picked.push(c);
  }
  return picked.sort((a, b) => a.start - b.start);
}

/* ---------------- gelombang suara ---------------- */
export async function computePeaks(blob, bucket = 0.02) {
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
  try {
    const at = await input.getPrimaryAudioTrack(); if (!at) return null;
    const dur = (await input.computeDuration()) || 0;
    if (dur > 900 && bucket < 0.08) bucket = 0.08;
    const peaks = new Float32Array(Math.ceil(dur / bucket) + 4);
    for await (const wb of new AudioBufferSink(at).buffers()) {
      const b = wb.buffer, sr = b.sampleRate, step = Math.max(1, Math.floor(sr * bucket / 6));
      for (let c = 0; c < b.numberOfChannels; c++) {
        const d = b.getChannelData(c);
        for (let i = 0; i < d.length; i += step) {
          const k = Math.floor((wb.timestamp + i / sr) / bucket), v = Math.abs(d[i]);
          if (k >= 0 && k < peaks.length && v > peaks[k]) peaks[k] = v;
        }
      }
    }
    return { peaks, bucket };
  } finally { try { input.dispose?.(); } catch { /* abaikan */ } }
}

/* ---------------- ekspor ---------------- */
async function pickFormat(W, H, fps, want) {
  const vOpt = { width: W, height: H, frameRate: fps }, aOpt = { numberOfChannels: 2, sampleRate: SR };
  if (want !== 'webm') {
    const v = await getFirstEncodableVideoCodec(['avc'], vOpt), a = await getFirstEncodableAudioCodec(['aac'], aOpt);
    if (v && a) return { fmt: new Mp4OutputFormat({ fastStart: 'in-memory' }), v, a, ext: 'mp4', mime: 'video/mp4' };
  }
  if (want !== 'mp4') {
    const v = await getFirstEncodableVideoCodec(['vp9', 'vp8', 'av1'], vOpt), a = await getFirstEncodableAudioCodec(['opus', 'vorbis'], aOpt);
    if (v && a) return { fmt: new WebMOutputFormat(), v, a, ext: 'webm', mime: 'video/webm' };
  }
  throw new Error('Browser ini belum bisa meng-encode video. Gunakan Chrome/Edge terbaru (desktop atau Android).');
}

export async function renderProject(p, media, opts = {}, onProgress = () => {}, signal) {
  const W = p.w, H = p.h, fps = p.fps || 30, D = projectDuration(p), fit = p.fit || 'fit';
  if (D <= 0) throw new Error('Timeline masih kosong');
  const abort = () => { if (signal && signal.aborted) throw new DOMException('Dibatalkan', 'AbortError'); };
  const sel = await pickFormat(W, H, fps, opts.format);
  const pool = createPool(media, W, H);

  const canvas = makeCanvas(W, H), ctx = canvas.getContext('2d');
  const output = new Output({ format: sel.fmt, target: new BufferTarget() });
  const vsrc = new CanvasSource(canvas, { codec: sel.v, quality: QUALITY[opts.quality] || QUALITY_HIGH });
  output.addVideoTrack(vsrc, { frameRate: fps });

  const layout = videoLayout(p);
  const asrc = audioSources(p).filter(s => {
    const m = media.get(s.mid);
    return m && m.kind !== 'image';
  });

  let withAudio = false;
  for (const s of asrc) { if (await pool.audioSink(s.mid)) { withAudio = true; break; } }
  let audioOut = null;
  if (withAudio) { audioOut = new AudioBufferSource({ codec: sel.a, quality: QUALITY_HIGH }); output.addAudioTrack(audioOut); }
  await output.start();

  const ovs = (p.o || []).filter(o => o.end > o.start), bitmaps = new Map();
  const loadImg = async (mid) => {
    if (!mid || bitmaps.has(mid)) return;
    const m = media.get(mid);
    if (!m) return;
    try { bitmaps.set(mid, await createImageBitmap(m.blob)); }
    catch { if (m.img) bitmaps.set(mid, m.img); }
  };
  for (const o of ovs) await loadImg(o.mid);
  for (const L of layout) {
    const c = L.clip;
    if (!c.solid && c.mid && media.get(c.mid)?.kind === 'image') await loadImg(c.mid);
  }
  const draws = (p.d || []).filter(d => d.end > d.start);
  const texts = (p.t || []).filter(t => t.end > t.start && String(t.text || '').trim());

  const totalFrames = Math.ceil(D * fps), dur = 1 / fps;
  let frame = 0;
  const paint = async (i, wc, clip, srcTime = 0) => {
    abort();
    const t = i / fps;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (clip && clip.solid) {
      ctx.fillStyle = clip.color || '#000';
      ctx.fillRect(0, 0, W, H);
    } else if (wc && wc.canvas) {
      drawVideoFrame(ctx, wc.canvas, wc.canvas.width, wc.canvas.height, W, H, clip, fit, srcTime);
    } else if (clip && clip.mid) {
      const bm = bitmaps.get(clip.mid);
      if (bm) {
        const bw = bm.width || bm.naturalWidth || 0;
        const bh = bm.height || bm.naturalHeight || 0;
        if (bw && bh) drawVideoFrame(ctx, bm, bw, bh, W, H, clip, fit, 0);
      }
    }
    for (const o of ovs) if (t >= o.start && t < o.end) {
      const bm = bitmaps.get(o.mid);
      if (bm) drawOverlay(ctx, bm, bm.width || bm.naturalWidth, bm.height || bm.naturalHeight, o, W, H);
    }
    for (const dr of draws) if (t >= dr.start && t < dr.end) drawMapping(ctx, dr, t, W, H, false);
    for (const tx of texts) if (t >= tx.start && t < tx.end) drawText(ctx, tx, W, H, t);
    await vsrc.add(t, dur);
    frame++;
    if (frame % 5 === 0) onProgress(Math.min(0.85, (frame / totalFrames) * (withAudio ? 0.85 : 0.98)), 'Render video');
  };

  let i = 0;
  try {
    for (const L of layout) {
      const iEnd = Math.min(totalFrames, Math.ceil(L.end * fps - 1e-9)), sp = L.clip.speed || 1;
      const idx = [], ts = [];
      for (; i < iEnd; i++) { idx.push(i); ts.push(Math.min(L.clip.out, L.clip.in + Math.max(0, i / fps - L.start) * sp)); }
      if (!idx.length) continue;

      const m = L.clip.mid ? media.get(L.clip.mid) : null;
      if (L.clip.solid || (m && m.kind === 'image')) {
        for (let k = 0; k < idx.length; k++) await paint(idx[k], null, L.clip, ts[k]);
        continue;
      }

      const sink = await pool.videoSink(L.clip.mid);
      if (!sink) { for (let k = 0; k < idx.length; k++) await paint(idx[k], null, L.clip, ts[k]); continue; }
      let n = 0;
      for await (const wc of sink.canvasesAtTimestamps(ts)) { await paint(idx[n], wc, L.clip, ts[n]); n++; }
      while (n < idx.length) { await paint(idx[n], null, L.clip, ts[n]); n++; }
    }
    while (i < totalFrames) { await paint(i, null, null, 0); i++; }
    vsrc.close();

    if (audioOut) {
      for (let c0 = 0; c0 < D - 1e-9; c0 += 30) {
        abort();
        const c1 = Math.min(D, c0 + 30);
        await audioOut.add(await mixRange(asrc, mid => pool.audioSink(mid), c0, c1, SR, 2));
        onProgress(0.85 + 0.14 * (c1 / D), 'Mixing audio');
      }
      audioOut.close();
    }

    await output.finalize();
    onProgress(1, 'Selesai');
    return { blob: new Blob([output.target.buffer], { type: sel.mime }), ext: sel.ext, mime: sel.mime, vcodec: sel.v, acodec: audioOut ? sel.a : null, duration: D };
  } finally {
    pool.dispose();
    for (const b of bitmaps.values()) {
      if (typeof ImageBitmap !== 'undefined' && b instanceof ImageBitmap) b.close?.();
    }
  }
}

/* ---------------- baca info media ---------------- */
export async function probeMedia(blob) {
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
  try {
    const vt = await input.getPrimaryVideoTrack(), at = await input.getPrimaryAudioTrack();
    let dur = 0; try { dur = await input.computeDuration(); } catch { /* abaikan */ }
    return { hasVideo: !!vt, hasAudio: !!at, w: vt ? vt.displayWidth : 0, h: vt ? vt.displayHeight : 0, dur: dur || 0, vcodec: vt ? vt.codec : null, acodec: at ? at.codec : null };
  } finally { try { input.dispose?.(); } catch { /* abaikan */ } }
}
