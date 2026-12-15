// preset.mjs — Engine Mandiri Preset, Efek Video, Transisi, Gaya Teks & Animasi (ala CapCut)
// Letakkan sejajar dengan editor-core.mjs di folder /vendor/.
// Untuk menambah atau meng-upgrade preset di masa depan, cukup edit file ini saja.

export const PRESET_VERSION = '2.0.0';

/* ============================================================================
 * 1. KATALOG PRESET (Otomatis dipakai oleh UI untuk membuat tombol/dropdown)
 * ============================================================================ */

export const TEXT_ANIM_IN = [
  { id: 'none', label: 'Tanpa Animasi' },
  { id: 'fade', label: 'Fade In' },
  { id: 'pop', label: 'Pop Bounce' },
  { id: 'spring-pop', label: 'Spring Elastic' },
  { id: 'zoom-in', label: 'Zoom In' },
  { id: 'zoom-out-in', label: 'Zoom Out In' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'slide-down', label: 'Slide Down' },
  { id: 'slide-left', label: 'Slide Left' },
  { id: 'slide-right', label: 'Slide Right' },
  { id: 'type', label: 'Typewriter' },
  { id: 'type-cursor', label: 'Typewriter + Cursor' },
  { id: 'word-pop', label: 'Word Pop (CapCut)' },
  { id: 'bounce-letter', label: 'Bounce Letter' },
  { id: 'drop-in', label: 'Drop Letter' },
  { id: 'tracking-in', label: 'Tracking In' },
  { id: 'blur-in', label: 'Blur In' },
  { id: 'glitch-in', label: 'Glitch RGB In' },
  { id: 'wipe-left', label: 'Wipe Left' },
  { id: 'wipe-right', label: 'Wipe Right' },
  { id: 'flip-in', label: 'Flip Fold In' },
];

export const TEXT_ANIM_OUT = [
  { id: 'none', label: 'Tanpa Animasi' },
  { id: 'fade', label: 'Fade Out' },
  { id: 'pop', label: 'Pop / Shrink Out' },
  { id: 'zoom-out', label: 'Zoom Out' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'slide-down', label: 'Slide Down' },
  { id: 'slide-left', label: 'Slide Left' },
  { id: 'slide-right', label: 'Slide Right' },
  { id: 'delete', label: 'Delete / Backspace' },
  { id: 'tracking-out', label: 'Tracking Out' },
  { id: 'drop-out', label: 'Drop Letter Out' },
  { id: 'blur-out', label: 'Blur Out' },
  { id: 'glitch-out', label: 'Glitch RGB Out' },
  { id: 'wipe-out', label: 'Wipe Out' },
];

export const TEXT_ANIM_LOOP = [
  { id: 'none', label: 'Diam' },
  { id: 'pulse', label: 'Pulse Denyut' },
  { id: 'float', label: 'Float Mengambang' },
  { id: 'wave', label: 'Wave Huruf' },
  { id: 'karaoke', label: 'Karaoke Highlight' },
  { id: 'shake', label: 'Impact Shake' },
  { id: 'glow-breath', label: 'Glow Breathing' },
  { id: 'flicker', label: 'Neon Flicker' },
];

export const TEXT_STYLE_PRESETS = [
  {
    id: 'none',
    label: 'Custom / Polos',
    style: {},
  },
  {
    id: 'capcut-bold',
    label: 'CapCut Bold Pop',
    style: {
      font: 'sans', bold: true, color: '#ffffff', bg: false,
      strokeColor: '#000000', strokeWidth: 0.16,
      shadowColor: 'rgba(0,0,0,0.75)', shadowBlur: 10, shadowOffsetY: 4,
    },
  },
  {
    id: 'hormozi',
    label: 'Hormozi Highlight',
    style: {
      font: 'impact', bold: true, uppercase: true, color: '#facc15', bg: false,
      strokeColor: '#09090b', strokeWidth: 0.2,
      shadowColor: 'rgba(0,0,0,0.85)', shadowBlur: 8, shadowOffsetY: 5,
      accentColor: '#34d399',
    },
  },
  {
    id: 'glass-pill',
    label: 'Glass Pill Dark',
    style: {
      font: 'sans', bold: true, color: '#f8fafc', bg: true,
      bgColor: 'rgba(15,23,42,0.72)', borderColor: 'rgba(255,255,255,0.22)',
      borderWidth: 1.5, radius: 0.45,
    },
  },
  {
    id: 'neon-cyan',
    label: 'Neon Cyan',
    style: {
      font: 'sans', bold: true, color: '#e0f2fe', bg: false,
      strokeColor: '#0284c7', strokeWidth: 0.08,
      glowColor: '#38bdf8', glowBlur: 22,
    },
  },
  {
    id: 'neon-emerald',
    label: 'Neon Profit',
    style: {
      font: 'sans', bold: true, color: '#ecfdf5', bg: false,
      strokeColor: '#059669', strokeWidth: 0.08,
      glowColor: '#34d399', glowBlur: 22,
    },
  },
  {
    id: 'neon-rose',
    label: 'Neon Loss / Alert',
    style: {
      font: 'sans', bold: true, color: '#fff1f2', bg: false,
      strokeColor: '#e11d48', strokeWidth: 0.08,
      glowColor: '#fb7185', glowBlur: 22,
    },
  },
  {
    id: 'editorial-gold',
    label: 'Editorial Gold',
    style: {
      font: 'serif', bold: true, color: '#f2efe8', bg: true,
      bgColor: 'rgba(16,18,20,0.84)', borderColor: '#c5a46d',
      borderWidth: 1.8, radius: 0.18,
    },
  },
  {
    id: 'terminal-mono',
    label: 'Terminal Mono',
    style: {
      font: 'mono', bold: true, color: '#34d399', bg: true,
      bgColor: 'rgba(9,12,17,0.88)', borderColor: 'rgba(52,211,153,0.45)',
      borderWidth: 1.5, radius: 0.16,
    },
  },
  {
    id: 'lower-third',
    label: 'Lower Third Bar',
    style: {
      font: 'sans', bold: true, color: '#f8fafc', bg: true,
      bgColor: 'rgba(17,20,26,0.88)', accentBar: '#c5a46d',
      radius: 0.14,
    },
  },
  {
    id: 'highlight-box',
    label: 'Highlight Box',
    style: {
      font: 'sans', bold: true, color: '#09090b', bg: true,
      bgColor: '#facc15', radius: 0.2,
    },
  },
];

export const VIDEO_COLOR_PRESETS = [
  { id: 'none', label: 'Original', filter: '', tint: null },
  {
    id: 'trading-dark',
    label: 'Trading Dark Contrast',
    filter: 'contrast(1.16) saturate(1.18) brightness(0.92)',
    tint: { color: 'rgba(6,10,18,0.14)', comp: 'multiply' },
  },
  {
    id: 'teal-orange',
    label: 'Cinematic Teal & Orange',
    filter: 'contrast(1.14) saturate(1.12)',
    tint: { color: 'rgba(20,120,130,0.12)', comp: 'soft-light' },
    warmHighlight: 'rgba(255,145,60,0.10)',
  },
  {
    id: 'warm-gold',
    label: 'Quiet Luxury Gold',
    filter: 'contrast(1.08) sepia(0.18) saturate(1.06) brightness(0.96)',
    tint: { color: 'rgba(197,164,109,0.12)', comp: 'soft-light' },
  },
  {
    id: 'bw-dramatic',
    label: 'B&W Dramatic',
    filter: 'grayscale(1) contrast(1.28) brightness(0.95)',
    tint: null,
  },
  {
    id: 'vivid-hdr',
    label: 'Vivid / HDR Boost',
    filter: 'contrast(1.15) saturate(1.35) brightness(1.04)',
    tint: null,
  },
];

export const VIDEO_FX_PRESETS = [
  { id: 'none', label: 'Tanpa Efek' },
  { id: 'vignette', label: 'Vignette Fokus' },
  { id: 'camera-shake', label: 'Camera Shake (Impact)' },
  { id: 'ken-burns-in', label: 'Slow Zoom In' },
  { id: 'ken-burns-out', label: 'Slow Zoom Out' },
  { id: 'flash-white', label: 'Flash White Awal' },
  { id: 'flash-gold', label: 'Flash Gold Awal' },
  { id: 'rgb-glitch', label: 'RGB Glitch Pulse' },
  { id: 'focus-blur', label: 'Soft Focus Blur' },
  { id: 'scanlines', label: 'CRT Scanlines' },
];

export const TRANSITION_PRESETS = [
  { id: 'none', label: 'Cut (Langsung)' },
  { id: 'dissolve', label: 'Cross Dissolve' },
  { id: 'dip-black', label: 'Dip to Black' },
  { id: 'dip-white', label: 'Dip to White' },
  { id: 'slide-left', label: 'Slide Left' },
  { id: 'slide-right', label: 'Slide Right' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'slide-down', label: 'Slide Down' },
  { id: 'zoom-in', label: 'Zoom In Cut' },
  { id: 'zoom-out', label: 'Zoom Out Cut' },
  { id: 'wipe-left', label: 'Wipe Left' },
  { id: 'wipe-right', label: 'Wipe Right' },
  { id: 'flash', label: 'Flash Impact' },
];

export const PRESET_CATALOG = {
  version: PRESET_VERSION,
  textAnimIn: TEXT_ANIM_IN,
  textAnimOut: TEXT_ANIM_OUT,
  textAnimLoop: TEXT_ANIM_LOOP,
  textStyles: TEXT_STYLE_PRESETS,
  videoColors: VIDEO_COLOR_PRESETS,
  videoFx: VIDEO_FX_PRESETS,
  transitions: TRANSITION_PRESETS,
};

/* ============================================================================
 * 2. EASING & MATH HELPERS
 * ============================================================================ */

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const easeOutCubic = x => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
export const easeInOutCubic = x => {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const easeOutBack = x => {
  const t = clamp(x, 0, 1);
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
export const easeOutElastic = x => {
  const t = clamp(x, 0, 1);
  if (t === 0 || t === 1) return t;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
};

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function getTextStylePreset(presetId) {
  return TEXT_STYLE_PRESETS.find(p => p.id === presetId) || TEXT_STYLE_PRESETS[0];
}

export function applyTextStylePreset(textObj, presetId) {
  const found = getTextStylePreset(presetId);
  return { ...textObj, stylePreset: found.id, ...(found.style || {}) };
}

/* ============================================================================
 * 3. ANIMASI KOTAK UMUM (Dipakai Bubble/Awan & Animasi Layer Sederhana)
 * ============================================================================ */

export function computeBoxAnim(fullText, curTime, start, end, animIn, animOut, animDur, W, H, animLoop = 'none') {
  let alpha = 1, scaleX = 1, scaleY = 1, dx = 0, dy = 0, blur = 0, glitch = 0, wipe = null;
  let dispText = String(fullText || '');

  if (curTime == null || start == null || end == null) {
    return { alpha, scale: 1, scaleX, scaleY, dx, dy, blur, glitch, wipe, dispText };
  }

  const total = Math.max(0.05, end - start);
  const d = clamp(animDur ?? 0.35, 0.08, Math.max(0.08, total / 2));
  const elIn = curTime - start;
  const elOut = end - curTime;
  const aIn = animIn || 'none';
  const aOut = animOut || 'none';

  if (elIn < 0 || elOut < 0) {
    return { alpha: 0, scale: 0.01, scaleX: 0.01, scaleY: 0.01, dx: 0, dy: 0, blur: 0, glitch: 0, wipe: null, dispText: '' };
  }

  // --- IN ---
  if (aIn !== 'none' && elIn < d) {
    const u = clamp(elIn / d, 0, 1);
    const e = easeOutCubic(u);
    if (aIn === 'fade') {
      alpha *= e;
    } else if (aIn === 'pop') {
      alpha *= clamp(u * 2.5, 0, 1);
      const s = Math.max(0.01, easeOutBack(u));
      scaleX *= s; scaleY *= s;
    } else if (aIn === 'spring-pop') {
      alpha *= clamp(u * 3, 0, 1);
      const s = Math.max(0.01, easeOutElastic(u));
      scaleX *= s; scaleY *= s;
    } else if (aIn === 'zoom-in') {
      alpha *= e;
      const s = 0.35 + 0.65 * e;
      scaleX *= s; scaleY *= s;
    } else if (aIn === 'zoom-out-in') {
      alpha *= e;
      const s = 1.65 - 0.65 * e;
      scaleX *= s; scaleY *= s;
    } else if (aIn === 'slide-up') {
      alpha *= e; dy += (1 - e) * H * 0.07;
    } else if (aIn === 'slide-down') {
      alpha *= e; dy -= (1 - e) * H * 0.07;
    } else if (aIn === 'slide-left') {
      alpha *= e; dx += (1 - e) * W * 0.09;
    } else if (aIn === 'slide-right') {
      alpha *= e; dx -= (1 - e) * W * 0.09;
    } else if (aIn === 'type' || aIn === 'type-cursor') {
      const k = Math.max(1, Math.ceil(dispText.length * u));
      dispText = dispText.slice(0, k) + (aIn === 'type-cursor' && u < 0.98 ? '|' : '');
    } else if (aIn === 'blur-in') {
      alpha *= e; blur = Math.max(blur, (1 - e) * 10);
    } else if (aIn === 'glitch-in') {
      alpha *= clamp(u * 2, 0, 1);
      glitch = (1 - u) * 1.0;
    } else if (aIn === 'wipe-left') {
      wipe = { dir: 'left', p: e };
    } else if (aIn === 'wipe-right') {
      wipe = { dir: 'right', p: e };
    } else if (aIn === 'flip-in') {
      alpha *= clamp(u * 2, 0, 1);
      scaleY *= Math.max(0.02, e);
    }
  }

  // --- OUT ---
  if (aOut !== 'none' && elOut < d) {
    const u = clamp(elOut / d, 0, 1); // 1 -> 0
    const e = easeInOutCubic(u);
    if (aOut === 'fade') {
      alpha *= e;
    } else if (aOut === 'pop') {
      alpha *= clamp(u * 2.2, 0, 1);
      const s = Math.max(0.01, e);
      scaleX *= s; scaleY *= s;
    } else if (aOut === 'zoom-out') {
      alpha *= e;
      const s = 1 + (1 - e) * 0.55;
      scaleX *= s; scaleY *= s;
    } else if (aOut === 'slide-up') {
      alpha *= e; dy -= (1 - e) * H * 0.07;
    } else if (aOut === 'slide-down') {
      alpha *= e; dy += (1 - e) * H * 0.07;
    } else if (aOut === 'slide-left') {
      alpha *= e; dx -= (1 - e) * W * 0.09;
    } else if (aOut === 'slide-right') {
      alpha *= e; dx += (1 - e) * W * 0.09;
    } else if (aOut === 'delete') {
      const k = Math.max(0, Math.floor(dispText.length * u));
      dispText = dispText.slice(0, k);
      if (u < 0.25) alpha *= u / 0.25;
      if (!dispText && u < 0.15) alpha = 0;
    } else if (aOut === 'blur-out') {
      alpha *= e; blur = Math.max(blur, (1 - e) * 10);
    } else if (aOut === 'glitch-out') {
      alpha *= clamp(u * 2, 0, 1);
      glitch = Math.max(glitch, (1 - u) * 1.0);
    } else if (aOut === 'wipe-out') {
      wipe = { dir: 'left', p: e };
    }
  }

  // --- LOOP ---
  if (animLoop && animLoop !== 'none') {
    const lt = Math.max(0, elIn);
    if (animLoop === 'pulse') {
      const s = 1 + Math.sin(lt * 5.2) * 0.055;
      scaleX *= s; scaleY *= s;
    } else if (animLoop === 'float') {
      dy += Math.sin(lt * 3.1) * H * 0.012;
    } else if (animLoop === 'shake') {
      dx += Math.sin(lt * 46) * W * 0.0045;
      dy += Math.cos(lt * 53) * H * 0.0045;
    } else if (animLoop === 'flicker') {
      const fl = Math.sin(lt * 37) * Math.sin(lt * 19);
      if (fl > 0.72) alpha *= 0.42;
    }
  }

  return {
    alpha: clamp(alpha, 0, 1),
    scale: (scaleX + scaleY) / 2,
    scaleX, scaleY, dx, dy, blur, glitch, wipe, dispText,
  };
}

/* ============================================================================
 * 4. ENGINE RENDER TEKS ALA CAPCUT (Style Presets + Per-Huruf / Per-Kata)
 * ============================================================================ */

function resolveTextConfig(t) {
  const preset = getTextStylePreset(t.stylePreset || 'none').style || {};
  return {
    ...preset,
    ...t,
    color: t.color || preset.color || '#ffffff',
    font: t.font || preset.font || 'sans',
    bold: t.bold != null ? t.bold : (preset.bold ?? true),
    bg: t.bg != null ? t.bg : !!preset.bg,
    bgColor: t.bgColor || preset.bgColor || 'rgba(0,0,0,0.6)',
  };
}

export function measurePresetText(ctx, t, W, H, fontsMap, overrideText = null) {
  const cfg = resolveTextConfig(t);
  const px = Math.max(8, ((cfg.size || 5) / 100) * H);
  const fontFace = (fontsMap && fontsMap[cfg.font]) || 'system-ui, sans-serif';
  ctx.font = `${cfg.bold ? 700 : 500} ${px}px ${fontFace}`;
  let raw = String(overrideText ?? cfg.text ?? '');
  if (cfg.uppercase) raw = raw.toUpperCase();
  const lines = raw.split('\n');
  const lh = px * 1.26;
  let w = 0;
  for (const ln of lines) w = Math.max(w, ctx.measureText(ln).width);
  const padX = px * 0.42;
  const padY = px * 0.28;
  const h = lines.length * lh;
  const align = cfg.align || 'center';
  const ax = (cfg.x ?? 0.5) * W;
  const cy = (cfg.y ?? 0.8) * H;
  const cx = align === 'left' ? ax + w / 2 : (align === 'right' ? ax - w / 2 : ax);
  const boxX = align === 'left' ? ax - padX : (align === 'right' ? ax - w - padX : ax - w / 2 - padX);
  return {
    cfg, px, fontFace, lines, lh, padX, padY, ax, cx, cy, w, h, align,
    box: { x: boxX, y: cy - h / 2 - padY, w: w + padX * 2, h: h + padY * 2 },
  };
}

function drawStyledGlyph(ctx, str, x, y, cfg, px, accentOverride = null) {
  ctx.save();
  if (cfg.glowColor) {
    ctx.shadowColor = cfg.glowColor;
    ctx.shadowBlur = cfg.glowBlur || px * 0.45;
  } else if (cfg.shadowColor) {
    ctx.shadowColor = cfg.shadowColor;
    ctx.shadowBlur = cfg.shadowBlur || 6;
    ctx.shadowOffsetY = cfg.shadowOffsetY || 3;
  }
  const strokeW = cfg.strokeWidth ? px * cfg.strokeWidth : (!cfg.bg ? px / 7 : 0);
  if (strokeW > 0) {
    ctx.lineWidth = strokeW;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = cfg.strokeColor || 'rgba(0,0,0,0.75)';
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = accentOverride || cfg.color || '#ffffff';
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function renderAnimatedText(ctx, t, W, H, curTime, fontsMap) {
  const M = measurePresetText(ctx, t, W, H, fontsMap);
  const cfg = M.cfg;
  const aIn = cfg.animIn || 'none';
  const aOut = cfg.animOut || 'none';
  const aLoop = cfg.animLoop || 'none';
  const start = cfg.start ?? 0;
  const end = cfg.end ?? (start + 3);
  const total = Math.max(0.05, end - start);
  const animDur = clamp(cfg.animDur ?? 0.4, 0.08, Math.max(0.08, total / 2));

  const fullStr = M.lines.join('\n');
  const boxAnim = computeBoxAnim(fullStr, curTime, start, end, aIn, aOut, animDur, W, H, aLoop);
  if (boxAnim.alpha <= 0.01 || boxAnim.scaleX <= 0.01 || boxAnim.scaleY <= 0.01) return M.box;

  const elIn = curTime != null ? (curTime - start) : animDur + 1;
  const elOut = curTime != null ? (end - curTime) : animDur + 1;

  ctx.save();
  ctx.globalAlpha *= boxAnim.alpha;

  if (boxAnim.blur > 0.2) {
    try { ctx.filter = `blur(${boxAnim.blur.toFixed(1)}px)`; } catch { /* Safari fallback */ }
  }

  ctx.translate(M.cx + boxAnim.dx, M.cy + boxAnim.dy);
  ctx.scale(boxAnim.scaleX, boxAnim.scaleY);
  ctx.translate(-M.cx, -M.cy);

  if (boxAnim.wipe) {
    const b = M.box;
    const wClip = b.w * clamp(boxAnim.wipe.p, 0, 1);
    ctx.beginPath();
    if (boxAnim.wipe.dir === 'right') ctx.rect(b.x + b.w - wClip, b.y - 20, wClip + 2, b.h + 40);
    else ctx.rect(b.x - 2, b.y - 20, wClip + 4, b.h + 40);
    ctx.clip();
  }

  // Background Box / Glass Pill / Lower Third
  if (cfg.bg) {
    const b = M.box;
    const rad = M.px * (cfg.radius ?? 0.25);
    ctx.save();
    roundRectPath(ctx, b.x, b.y, b.w, b.h, rad);
    ctx.fillStyle = cfg.bgColor;
    ctx.fill();
    if (cfg.borderColor) {
      ctx.lineWidth = cfg.borderWidth || 1.5;
      ctx.strokeStyle = cfg.borderColor;
      ctx.stroke();
    }
    if (cfg.accentBar) {
      const barW = Math.max(4, M.px * 0.16);
      roundRectPath(ctx, b.x, b.y, barW, b.h, Math.min(rad, barW / 2));
      ctx.fillStyle = cfg.accentBar;
      ctx.fill();
    }
    ctx.restore();
  }

  // Glow breathing loop
  const drawCfg = { ...cfg };
  if (aLoop === 'glow-breath' && curTime != null) {
    const pulse = 0.5 + 0.5 * Math.sin(Math.max(0, elIn) * 4.5);
    drawCfg.glowColor = cfg.glowColor || cfg.color || '#34d399';
    drawCfg.glowBlur = Math.round(M.px * (0.2 + 0.55 * pulse));
  }

  ctx.font = `${cfg.bold ? 700 : 500} ${M.px}px ${M.fontFace}`;
  ctx.textBaseline = 'middle';

  const isPerLetter = ['bounce-letter', 'drop-in', 'tracking-in'].includes(aIn)
    || ['tracking-out', 'drop-out'].includes(aOut)
    || aLoop === 'wave';
  const isPerWord = aIn === 'word-pop' || aLoop === 'karaoke';

  if (boxAnim.glitch > 0.05) {
    const shift = boxAnim.glitch * M.px * 0.22;
    ctx.save();
    ctx.globalAlpha *= 0.65;
    ctx.textAlign = M.align;
    M.lines.forEach((ln, i) => {
      const y = M.cy - M.h / 2 + M.lh * (i + 0.5);
      ctx.fillStyle = '#06b6d4';
      ctx.fillText(ln, M.ax - shift, y);
      ctx.fillStyle = '#f43f5e';
      ctx.fillText(ln, M.ax + shift, y);
    });
    ctx.restore();
  }

  if (isPerWord && curTime != null) {
    const allWords = [];
    M.lines.forEach((ln, li) => {
      const parts = ln.split(/(\s+)/);
      parts.forEach(p => { if (p.trim()) allWords.push({ li, txt: p }); });
    });
    const totalWords = Math.max(1, allWords.length);
    const activeWordIdx = aLoop === 'karaoke'
      ? Math.min(totalWords - 1, Math.floor(clamp((curTime - start) / total, 0, 0.999) * totalWords))
      : -1;

    let wordCursor = 0;
    ctx.textAlign = 'left';
    M.lines.forEach((ln, li) => {
      const lineW = ctx.measureText(ln).width;
      const startX = M.align === 'left' ? M.ax : (M.align === 'right' ? M.ax - lineW : M.ax - lineW / 2);
      const y = M.cy - M.h / 2 + M.lh * (li + 0.5);
      let curX = startX;
      const tokens = ln.split(/(\s+)/);
      for (const tok of tokens) {
        const tw = ctx.measureText(tok).width;
        if (!tok.trim()) { curX += tw; continue; }
        const wi = wordCursor++;
        let wScale = 1, wAlpha = 1, wColor = null;

        if (aIn === 'word-pop' && elIn < animDur * 1.4) {
          const step = (animDur * 1.2) / totalWords;
          const u = clamp((elIn - wi * step * 0.65) / Math.max(0.12, step), 0, 1);
          if (u <= 0) wAlpha = 0;
          else { wAlpha = clamp(u * 2.5, 0, 1); wScale = easeOutBack(u); }
        }
        if (aLoop === 'karaoke' && wi === activeWordIdx) {
          wScale *= 1.12;
          wColor = cfg.accentColor || '#34d399';
        }
        if (wAlpha > 0.01) {
          ctx.save();
          ctx.globalAlpha *= wAlpha;
          const wcx = curX + tw / 2;
          ctx.translate(wcx, y);
          ctx.scale(wScale, wScale);
          drawStyledGlyph(ctx, tok, -tw / 2, 0, drawCfg, M.px, wColor);
          ctx.restore();
        }
        curX += tw;
      }
    });
  } else if (isPerLetter && curTime != null) {
    const totalChars = Math.max(1, fullStr.replace(/\n/g, '').length);
    let charCursor = 0;
    ctx.textAlign = 'left';

    let trackingExtra = 0;
    if (aIn === 'tracking-in' && elIn < animDur) {
      trackingExtra = (1 - easeOutCubic(clamp(elIn / animDur, 0, 1))) * M.px * 0.55;
    }
    if (aOut === 'tracking-out' && elOut < animDur) {
      trackingExtra = Math.max(trackingExtra, (1 - easeInOutCubic(clamp(elOut / animDur, 0, 1))) * M.px * 0.65);
    }

    M.lines.forEach((ln, li) => {
      const chars = Array.from(ln);
      const widths = chars.map(ch => ctx.measureText(ch).width);
      const lineW = widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * trackingExtra;
      const startX = M.align === 'left' ? M.ax : (M.align === 'right' ? M.ax - lineW : M.ax - lineW / 2);
      const y = M.cy - M.h / 2 + M.lh * (li + 0.5);
      let curX = startX;

      chars.forEach((ch, ci) => {
        const cw = widths[ci];
        const idx = charCursor++;
        let cAlpha = 1, cScale = 1, cDy = 0;

        if (aIn === 'bounce-letter' && elIn < animDur * 1.4) {
          const stagger = (animDur * 0.85) / totalChars;
          const u = clamp((elIn - idx * stagger) / Math.max(0.14, animDur * 0.55), 0, 1);
          if (u <= 0) cAlpha = 0;
          else { cAlpha = clamp(u * 2.5, 0, 1); cScale = easeOutBack(u); cDy += (1 - easeOutCubic(u)) * M.px * 0.45; }
        } else if (aIn === 'drop-in' && elIn < animDur * 1.4) {
          const stagger = (animDur * 0.8) / totalChars;
          const u = clamp((elIn - idx * stagger) / Math.max(0.14, animDur * 0.55), 0, 1);
          if (u <= 0) cAlpha = 0;
          else { cAlpha = clamp(u * 2.4, 0, 1); cDy -= (1 - easeOutCubic(u)) * M.px * 0.9; }
        }

        if (aOut === 'drop-out' && elOut < animDur) {
          const stagger = (animDur * 0.5) / totalChars;
          const u = clamp((elOut - (totalChars - 1 - idx) * stagger * 0.5) / Math.max(0.1, animDur * 0.5), 0, 1);
          cAlpha *= u;
          cDy += (1 - u) * M.px * 0.85;
        }

        if (aLoop === 'wave') {
          cDy += Math.sin(Math.max(0, elIn) * 6.5 - idx * 0.55) * M.px * 0.16;
        }

        if (cAlpha > 0.01 && ch !== ' ') {
          ctx.save();
          ctx.globalAlpha *= cAlpha;
          ctx.translate(curX + cw / 2, y + cDy);
          ctx.scale(cScale, cScale);
          drawStyledGlyph(ctx, ch, -cw / 2, 0, drawCfg, M.px);
          ctx.restore();
        }
        curX += cw + trackingExtra;
      });
    });
  } else {
    const dispLines = String(boxAnim.dispText || '').split('\n');
    ctx.textAlign = M.align;
    dispLines.forEach((ln, i) => {
      const y = M.cy - M.h / 2 + M.lh * (i + 0.5);
      drawStyledGlyph(ctx, ln, M.ax, y, drawCfg, M.px);
    });
  }

  ctx.restore();
  return M.box;
}

/* ============================================================================
 * 5. VIDEO COLOR GRADING & MOTION / VISUAL FX (100% Canvas 2D Offline)
 * ============================================================================ */

export function getVideoMotionTransform(clip, localTime, clipDuration) {
  const fx = (clip && clip.fxPreset) || 'none';
  const dur = Math.max(0.1, clipDuration || 1);
  const u = clamp((localTime || 0) / dur, 0, 1);
  let zoomMul = 1, oxAdd = 0, oyAdd = 0;

  if (fx === 'ken-burns-in') {
    zoomMul = 1 + 0.16 * u;
  } else if (fx === 'ken-burns-out') {
    zoomMul = 1.16 - 0.16 * u;
  } else if (fx === 'camera-shake') {
    const t = localTime || 0;
    const decay = Math.exp(-t * 2.2) * 0.65 + 0.35;
    zoomMul = 1.05;
    oxAdd = Math.sin(t * 48) * 0.012 * decay;
    oyAdd = Math.cos(t * 57) * 0.012 * decay;
  }
  return { zoomMul, oxAdd, oyAdd };
}

export function applyVideoColorPre(ctx, clip) {
  const colorId = (clip && clip.colorPreset) || 'none';
  const fxId = (clip && clip.fxPreset) || 'none';
  const preset = VIDEO_COLOR_PRESETS.find(c => c.id === colorId);
  const filters = [];
  if (preset && preset.filter) filters.push(preset.filter);
  if (fxId === 'focus-blur') filters.push('blur(3px)');
  if (filters.length) {
    try { ctx.filter = filters.join(' '); } catch { /* abaikan bila tidak didukung */ }
  }
}

export function clearVideoFilter(ctx) {
  try { ctx.filter = 'none'; } catch { /* abaikan */ }
}

export function applyVideoFxPost(ctx, clip, localTime, clipDuration, W, H) {
  if (!clip) return;
  const colorId = clip.colorPreset || 'none';
  const fxId = clip.fxPreset || 'none';

  // Color tint fallback (tetap terlihat di iOS Safari meski ctx.filter diabaikan)
  const colorPreset = VIDEO_COLOR_PRESETS.find(c => c.id === colorId);
  if (colorPreset && colorPreset.tint) {
    ctx.save();
    ctx.globalCompositeOperation = colorPreset.tint.comp || 'source-over';
    ctx.fillStyle = colorPreset.tint.color;
    ctx.fillRect(0, 0, W, H);
    if (colorPreset.warmHighlight) {
      const gr = ctx.createLinearGradient(0, 0, W, H);
      gr.addColorStop(0, colorPreset.warmHighlight);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  if (fxId === 'none') return;

  if (fxId === 'vignette') {
    ctx.save();
    const r = Math.hypot(W, H) * 0.6;
    const g = ctx.createRadialGradient(W / 2, H / 2, r * 0.35, W / 2, H / 2, r);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.68)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  } else if (fxId === 'flash-white' || fxId === 'flash-gold') {
    const t = localTime || 0;
    if (t >= 0 && t < 0.45) {
      const a = Math.pow(1 - t / 0.45, 2) * 0.85;
      ctx.save();
      ctx.fillStyle = fxId === 'flash-gold' ? `rgba(250,204,21,${a})` : `rgba(255,255,255,${a})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  } else if (fxId === 'rgb-glitch') {
    const t = localTime || 0;
    const pulse = Math.sin(t * 24) * Math.sin(t * 9);
    if (Math.abs(pulse) > 0.55) {
      ctx.save();
      const bars = 4;
      for (let i = 0; i < bars; i++) {
        const bh = Math.max(4, Math.round(H * (0.02 + ((i * 17) % 5) * 0.012)));
        const by = Math.floor(((Math.sin(t * 31 + i * 7) * 0.5 + 0.5)) * (H - bh));
        ctx.fillStyle = i % 2 === 0 ? 'rgba(34,211,238,0.22)' : 'rgba(244,63,94,0.22)';
        ctx.fillRect(0, by, W, bh);
      }
      ctx.restore();
    }
  } else if (fxId === 'scanlines') {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    const step = Math.max(3, Math.round(H / 180));
    for (let y = 0; y < H; y += step * 2) {
      ctx.fillRect(0, y, W, step);
    }
    ctx.restore();
  }
}

/* ============================================================================
 * 6. TRANSISI ANTAR KLIP VIDEO
 * ============================================================================ */

export function drawClipTransition(ctx, prevCanvas, nextCanvas, transitionId, progress, W, H) {
  const p = clamp(progress, 0, 1);
  const e = easeInOutCubic(p);
  const id = transitionId || 'none';

  ctx.save();
  if (id === 'dissolve') {
    ctx.drawImage(prevCanvas, 0, 0, W, H);
    ctx.globalAlpha = e;
    ctx.drawImage(nextCanvas, 0, 0, W, H);
  } else if (id === 'dip-black' || id === 'dip-white') {
    const col = id === 'dip-white' ? '#ffffff' : '#000000';
    if (p < 0.5) {
      ctx.drawImage(prevCanvas, 0, 0, W, H);
      ctx.fillStyle = col;
      ctx.globalAlpha = p * 2;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.drawImage(nextCanvas, 0, 0, W, H);
      ctx.fillStyle = col;
      ctx.globalAlpha = (1 - p) * 2;
      ctx.fillRect(0, 0, W, H);
    }
  } else if (id === 'slide-left') {
    const ox = -W * e;
    ctx.drawImage(prevCanvas, ox, 0, W, H);
    ctx.drawImage(nextCanvas, ox + W, 0, W, H);
  } else if (id === 'slide-right') {
    const ox = W * e;
    ctx.drawImage(prevCanvas, ox, 0, W, H);
    ctx.drawImage(nextCanvas, ox - W, 0, W, H);
  } else if (id === 'slide-up') {
    const oy = -H * e;
    ctx.drawImage(prevCanvas, 0, oy, W, H);
    ctx.drawImage(nextCanvas, 0, oy + H, W, H);
  } else if (id === 'slide-down') {
    const oy = H * e;
    ctx.drawImage(prevCanvas, 0, oy, W, H);
    ctx.drawImage(nextCanvas, 0, oy - H, W, H);
  } else if (id === 'zoom-in') {
    if (p < 0.5) {
      const s = 1 + (p * 2) * 0.45;
      ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
      ctx.drawImage(prevCanvas, 0, 0, W, H);
    } else {
      const s = 1.45 - ((p - 0.5) * 2) * 0.45;
      ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
      ctx.drawImage(nextCanvas, 0, 0, W, H);
    }
  } else if (id === 'zoom-out') {
    if (p < 0.5) {
      const s = 1 - (p * 2) * 0.25;
      ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
      ctx.drawImage(prevCanvas, 0, 0, W, H);
    } else {
      const s = 0.75 + ((p - 0.5) * 2) * 0.25;
      ctx.translate(W / 2, H / 2); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
      ctx.drawImage(nextCanvas, 0, 0, W, H);
    }
  } else if (id === 'wipe-left') {
    ctx.drawImage(prevCanvas, 0, 0, W, H);
    ctx.beginPath();
    ctx.rect(0, 0, W * e, H);
    ctx.clip();
    ctx.drawImage(nextCanvas, 0, 0, W, H);
  } else if (id === 'wipe-right') {
    ctx.drawImage(prevCanvas, 0, 0, W, H);
    ctx.beginPath();
    ctx.rect(W * (1 - e), 0, W * e, H);
    ctx.clip();
    ctx.drawImage(nextCanvas, 0, 0, W, H);
  } else if (id === 'flash') {
    ctx.drawImage(p < 0.5 ? prevCanvas : nextCanvas, 0, 0, W, H);
    const a = 1 - Math.abs(p - 0.5) * 2;
    ctx.fillStyle = `rgba(255,255,255,${clamp(a, 0, 1)})`;
    ctx.fillRect(0, 0, W, H);
  } else {
    ctx.drawImage(nextCanvas, 0, 0, W, H);
  }
  ctx.restore();
}
