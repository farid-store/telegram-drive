// api/get.js — Serverless (Node, region sin1) — ORKESTRATOR ekstraksi
// Urutan provider YouTube:
//   1. yt-innertube : API internal YouTube (ANDROID_VR → IOS → TV_EMBEDDED), cepat & tanpa butuh cookies
//   2. yt-dlp       : /api/extract (Python + QuickJS + cookies/proxy bila diset)
//   3. yt-mirrors   : Fallback Piped / Invidious publik (stream ter-proxy, lolos blokir IP Vercel)
//   4. cobalt       : Opsional, bila COBALT_API_URL di-set
//
// ENV opsional tambahan:
//   PIPED_INSTANCES      daftar API Piped dipisah koma
//   INVIDIOUS_INSTANCES  daftar API Invidious dipisah koma
//   COBALT_API_URL       bisa 1 URL atau beberapa URL dipisah koma

const crypto = require('crypto');
const store = require('../lib/store');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SIGN_SECRET = process.env.SIGN_SECRET || '';
const TERABOX_API = process.env.TERABOX_API || 'https://terabox-worker.robinkumarshakya103.workers.dev/api';
const COBALT_URLS = (process.env.COBALT_API_URL || '').split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
const COBALT_API_KEY = process.env.COBALT_API_KEY || '';

const DEFAULT_PIPED = [
  'https://api.piped.private.coffee',
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://pipedapi.drgns.space',
];
const DEFAULT_INVIDIOUS = [
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://invidious.f5.si',
  'https://yewtu.be',
];

const PIPED_INSTANCES = (process.env.PIPED_INSTANCES ? process.env.PIPED_INSTANCES.split(',') : DEFAULT_PIPED)
  .map(s => s.trim().replace(/\/$/, '')).filter(Boolean);
const INVIDIOUS_INSTANCES = (process.env.INVIDIOUS_INSTANCES ? process.env.INVIDIOUS_INSTANCES.split(',') : DEFAULT_INVIDIOUS)
  .map(s => s.trim().replace(/\/$/, '')).filter(Boolean);

const YOUTUBE = ['youtube.com', 'youtu.be', 'music.youtube.com', 'm.youtube.com'];
const TERABOX = ['terabox.com', 'terabox.app', '1024terabox.com', 'freeterabox.com', 'terabox.tech', 'teraboxapp.com', 'dubox.com', '4funbox.com', 'mirrobox.com', 'nephobox.com'];
const DOOD = ['doodstream.com', 'dood.watch', 'dood.to', 'dood.so', 'dood.la', 'dood.ws', 'dood.sh', 'dood.pm', 'dood.wf', 'dood.cx', 'dood.li', 'dooood.com', 'doods.pro', 'ds2play.com', 'ds2video.com', 'd0o0d.com', 'do7go.com', 'd000d.com', 'd0000d.com'];
const TIKTOK = ['tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'];
const TWITTER = ['twitter.com', 'x.com', 'fxtwitter.com', 'vxtwitter.com', 'fixupx.com'];

const AUDIO_EXT = ['mp3', 'm4a', 'aac', 'opus', 'ogg', 'flac', 'wav', 'weba'];
const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif'];

const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
const inList = (h, list) => list.some(d => h === d || h.endsWith('.' + d));

function fmtSize(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return '';
  if (n >= 1024 * 1024 * 1024) return (n / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' MB';
  return Math.round(n / 1024) + ' KB';
}

function extractYtId(url) {
  try {
    const u = new URL(url);
    const h = u.hostname.replace(/^www\./, '').toLowerCase();
    let id = '';
    if (h === 'youtu.be') {
      id = u.pathname.slice(1).split('/')[0];
    } else if (inList(h, YOUTUBE)) {
      if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
      else {
        const m = u.pathname.match(/^\/(?:shorts|live|embed|v)\/([\w-]{11})/);
        if (m) id = m[1];
      }
    }
    return /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

function cleanUrl(raw) {
  const u = new URL(raw);
  ['mibextid', 'si', 'fbclid', 'igshid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'feature'].forEach(k => u.searchParams.delete(k));
  return u.href;
}

async function resolveShort(url) {
  const h = hostOf(url);
  const p = new URL(url).pathname;
  if (h === 'fb.watch' || (h.endsWith('facebook.com') && /^\/share\//.test(p))) {
    try {
      const r = await fetch(url, { redirect: 'follow', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(8000) });
      if (r.url && r.url !== url && !/login/.test(r.url)) return r.url;
    } catch {}
  }
  return url;
}

function extFromUrl(url) {
  try {
    const u = new URL(url);
    const mime = u.searchParams.get('mime');
    if (mime) {
      const sub = mime.split('/')[1];
      if (sub) return sub === 'mpeg' ? 'mp3' : sub.replace('x-', '');
    }
    const m = u.pathname.match(/\.([a-z0-9]{2,5})$/i);
    if (m) return m[1].toLowerCase();
  } catch {}
  return '';
}

function extFromMime(mime) {
  const m = String(mime || '').toLowerCase();
  if (m.includes('mp4')) return m.startsWith('audio/') ? 'm4a' : 'mp4';
  if (m.includes('webm')) return m.startsWith('audio/') ? 'webm' : 'webm';
  if (m.includes('mpeg')) return 'mp3';
  if (m.includes('ogg') || m.includes('opus')) return 'opus';
  if (m.includes('aac')) return 'm4a';
  if (m.includes('mpegurl')) return 'm3u8';
  return '';
}

function normMedia(m) {
  const url = m && (m.url || m.link || m.download_url || m.src);
  if (!url || !/^https?:\/\//i.test(url)) return null;
  let ext = String(m.extension || m.ext || '').toLowerCase().replace('.', '') || extFromUrl(url);
  let type = String(m.type || '').toLowerCase();
  if (type === 'photo') type = 'image';
  if (type === 'gif') type = 'video';
  if (!['video', 'audio', 'image', 'subtitle'].includes(type)) {
    type = AUDIO_EXT.includes(ext) ? 'audio' : IMAGE_EXT.includes(ext) ? 'image' : 'video';
  }
  if (!ext) ext = type === 'audio' ? 'mp3' : type === 'image' ? 'jpg' : type === 'subtitle' ? 'vtt' : 'mp4';
  return {
    url, type, extension: ext,
    quality: String(m.quality || m.label || m.resolution || '').trim(),
    size: m.size ? String(m.size) : undefined,
    filename: m.filename || m.file_name || undefined,
    ref: m.ref || undefined,
  };
}

const safeName = s => String(s || '').replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

function buildName(title, m) {
  if (m.type === 'subtitle') {
    const lang = (String(m.quality || '').split(' ')[0] || 'sub').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'sub';
    return `${safeName(title) || 'VaultDL'}.${lang}.${m.extension}`;
  }
  const base = safeName(m.filename ? m.filename.replace(/\.[a-z0-9]{2,5}$/i, '') : title) || 'VaultDL';
  const q = !m.filename && /\d{3,4}p/.test(m.quality) ? ' ' + m.quality.match(/\d{3,4}p/)[0] : '';
  return `${base}${q}.${m.extension}`;
}

function sign(url, ref) {
  return crypto.createHmac('sha256', SIGN_SECRET).update(url + '|' + (ref || '')).digest('hex').slice(0, 32);
}

function dlLink(m, title) {
  if (['m3u8', 'mpd'].includes(m.extension)) return null;
  const p = new URLSearchParams({ url: m.url, name: buildName(title, m) });
  if (m.ref) p.set('ref', m.ref);
  if (SIGN_SECRET) p.set('sig', sign(m.url, m.ref));
  return '/api/dl?' + p.toString();
}

// =====================================================================
// PROVIDER YOUTUBE BARU #1: Direct InnerTube (ANDROID_VR → IOS → TV)
// =====================================================================
const YT_CLIENTS = [
  {
    name: 'ANDROID_VR',
    ua: 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
    body: id => ({
      videoId: id,
      contentCheckOk: true,
      racyCheckOk: true,
      context: {
        client: {
          clientName: 'ANDROID_VR',
          clientVersion: '1.60.19',
          deviceMake: 'Oculus',
          deviceModel: 'Quest 3',
          osName: 'Android',
          osVersion: '12L',
          androidSdkVersion: 32,
          hl: 'en',
          gl: 'US',
        },
      },
    }),
  },
  {
    name: 'IOS',
    ua: 'com.google.ios.youtube/19.45.4 (iPhone16,2; U; CPU iOS 18_1_0 like Mac OS X;)',
    body: id => ({
      videoId: id,
      contentCheckOk: true,
      racyCheckOk: true,
      context: {
        client: {
          clientName: 'IOS',
          clientVersion: '19.45.4',
          deviceMake: 'Apple',
          deviceModel: 'iPhone16,2',
          osName: 'iPhone',
          osVersion: '18.1.0.22B83',
          hl: 'en',
          gl: 'US',
        },
      },
    }),
  },
  {
    name: 'TV_EMBEDDED',
    ua: UA,
    body: id => ({
      videoId: id,
      contentCheckOk: true,
      racyCheckOk: true,
      context: {
        client: {
          clientName: 'TVHTML5_SIMPLY_EMBEDDED_PLAYER',
          clientVersion: '2.0',
          hl: 'en',
          gl: 'US',
        },
        thirdParty: { embedUrl: 'https://www.youtube.com/' },
      },
    }),
  },
];

async function viaYtInnerTube(url, ctx) {
  const id = extractYtId(url);
  if (!id) throw new Error('ID video YouTube tidak valid');

  const errs = [];
  for (const c of YT_CLIENTS) {
    try {
      const r = await fetch('https://youtubei.googleapis.com/youtubei/v1/player?prettyPrint=false', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'user-agent': c.ua,
          'accept-language': 'en-US,en;q=0.9',
        },
        body: JSON.stringify(c.body(id)),
        signal: ctx.t(8500),
      });
      if (!r.ok) { errs.push(`${c.name}: HTTP ${r.status}`); continue; }
      const j = await r.json();
      const ps = j.playabilityStatus || {};
      if (ps.status !== 'OK') {
        errs.push(`${c.name}: ${ps.status || 'ERR'} (${ps.reason || 'blocked'})`);
        continue;
      }

      const sd = j.streamingData || {};
      const vd = j.videoDetails || {};
      const medias = [];
      const seen = new Set();

      // 1. Format muxed (video + audio langsung)
      for (const f of (sd.formats || [])) {
        if (!f.url) continue;
        const ext = extFromMime(f.mimeType) || 'mp4';
        const q = f.qualityLabel || (f.height ? f.height + 'p' : '720p');
        const key = `mux:${q}:${ext}`;
        if (seen.has(key)) continue;
        seen.add(key);
        medias.push({
          url: f.url,
          type: 'video',
          extension: ext,
          quality: q,
          size: fmtSize(f.contentLength) || undefined,
        });
      }

      // 2. Adaptive video-only (1080p / 1440p / 4K — ditandai "tanpa audio" agar tombol Gabung MP4 muncul)
      const bestAdapt = new Map();
      for (const f of (sd.adaptiveFormats || [])) {
        if (!f.url) continue;
        const mime = String(f.mimeType || '').toLowerCase();
        if (mime.startsWith('video/')) {
          const h = Number(f.height) || 0;
          if (h < 480) continue;
          const ext = extFromMime(mime) || 'mp4';
          const q = f.qualityLabel || `${h}p`;
          const key = `${h}:${ext}`;
          const prev = bestAdapt.get(key);
          // Prioritaskan avc1 (H.264) agar kompatibel penuh saat digabung di browser
          const score = (mime.includes('avc1') ? 1e9 : 0) + (Number(f.bitrate) || 0);
          if (!prev || score > prev.score) {
            bestAdapt.set(key, {
              score,
              item: {
                url: f.url,
                type: 'video',
                extension: ext,
                quality: q,
                size: [fmtSize(f.contentLength), 'tanpa audio'].filter(Boolean).join(' · '),
              },
            });
          }
        } else if (mime.startsWith('audio/')) {
          const ext = extFromMime(mime) || 'm4a';
          const kbps = f.bitrate ? Math.round(f.bitrate / 1000) + ' kbps' : 'Audio';
          const key = `aud:${ext}:${kbps}`;
          if (seen.has(key)) continue;
          seen.add(key);
          medias.push({
            url: f.url,
            type: 'audio',
            extension: ext,
            quality: kbps,
            size: fmtSize(f.contentLength) || undefined,
          });
        }
      }
      for (const v of bestAdapt.values()) medias.push(v.item);

      // 3. HLS manifest cadangan jika hanya ada HLS
      if (!medias.length && sd.hlsManifestUrl) {
        medias.push({ url: sd.hlsManifestUrl, type: 'video', extension: 'm3u8', quality: 'HLS Best' });
      }

      if (!medias.length) {
        errs.push(`${c.name}: format tanpa URL langsung`);
        continue;
      }

      const thumbs = (vd.thumbnail && vd.thumbnail.thumbnails) || [];
      const thumb = thumbs.length ? thumbs[thumbs.length - 1].url : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
      return {
        title: vd.title || 'YouTube Video',
        thumbnail: thumb,
        source: `YouTube (${c.name})`,
        author: vd.author || 'YouTube',
        medias,
      };
    } catch (e) {
      errs.push(`${c.name}: ${e.message}`);
    }
  }
  const err = new Error(errs.join(' ; ') || 'InnerTube diblokir');
  err.kind = 'bot_check';
  throw err;
}

// =====================================================================
// PROVIDER YOUTUBE BARU #2: Piped & Invidious Mirrors (Proxy Streams)
// =====================================================================
async function fetchPipedOne(base, id, ctx) {
  const r = await fetch(`${base}/streams/${id}`, {
    headers: { accept: 'application/json', 'user-agent': UA },
    signal: ctx.t(6500),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  if (j.error || !j.title) throw new Error(j.error || 'kosong');
  const medias = [];
  const seen = new Set();

  for (const s of (j.videoStreams || [])) {
    if (!s.url || !/^https?:\/\//i.test(s.url)) continue;
    const ext = extFromMime(s.mimeType) || String(s.format || 'mp4').toLowerCase().replace('mpeg_4', 'mp4');
    const q = s.quality || (s.height ? s.height + 'p' : 'HD');
    const key = `v:${q}:${ext}:${s.videoOnly ? 1 : 0}`;
    if (seen.has(key)) continue;
    seen.add(key);
    medias.push({
      url: s.url,
      type: 'video',
      extension: ext === 'webm' ? 'webm' : 'mp4',
      quality: q,
      size: [fmtSize(s.contentLength), s.videoOnly ? 'tanpa audio' : ''].filter(Boolean).join(' · ') || undefined,
    });
  }
  for (const a of (j.audioStreams || []).slice(0, 4)) {
    if (!a.url || !/^https?:\/\//i.test(a.url)) continue;
    const ext = extFromMime(a.mimeType) || 'm4a';
    medias.push({
      url: a.url,
      type: 'audio',
      extension: ext,
      quality: a.quality || (a.bitrate ? Math.round(a.bitrate / 1000) + ' kbps' : 'Audio'),
      size: fmtSize(a.contentLength) || undefined,
    });
  }
  if (!medias.length && j.hls) medias.push({ url: j.hls, type: 'video', extension: 'm3u8', quality: 'HLS' });
  if (!medias.length) throw new Error('tanpa stream');
  return {
    title: j.title,
    thumbnail: j.thumbnailUrl || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    source: 'YouTube (Piped)',
    author: j.uploader || 'YouTube',
    medias,
  };
}

async function fetchInvidiousOne(base, id, ctx) {
  const r = await fetch(`${base}/api/v1/videos/${id}?local=true`, {
    headers: { accept: 'application/json', 'user-agent': UA },
    signal: ctx.t(6500),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  if (j.error || !j.title) throw new Error(j.error || 'kosong');
  const medias = [];
  const abs = u => {
    try { return new URL(u, base).href; } catch { return ''; }
  };

  for (const f of (j.formatStreams || [])) {
    const u = abs(f.url);
    if (!u) continue;
    medias.push({
      url: u,
      type: 'video',
      extension: String(f.container || 'mp4').toLowerCase(),
      quality: f.qualityLabel || f.resolution || '720p',
      size: fmtSize(f.clen) || undefined,
    });
  }
  for (const f of (j.adaptiveFormats || [])) {
    const u = abs(f.url);
    if (!u) continue;
    const t = String(f.type || '').toLowerCase();
    if (t.startsWith('video/')) {
      const h = parseInt(f.resolution || f.qualityLabel || '0', 10) || 0;
      if (h < 480) continue;
      medias.push({
        url: u,
        type: 'video',
        extension: String(f.container || extFromMime(t) || 'mp4').toLowerCase(),
        quality: f.qualityLabel || `${h}p`,
        size: [fmtSize(f.clen), 'tanpa audio'].filter(Boolean).join(' · '),
      });
    } else if (t.startsWith('audio/')) {
      medias.push({
        url: u,
        type: 'audio',
        extension: String(f.container || extFromMime(t) || 'm4a').toLowerCase(),
        quality: f.bitrate ? Math.round(Number(f.bitrate) / 1000) + ' kbps' : 'Audio',
        size: fmtSize(f.clen) || undefined,
      });
    }
  }
  if (!medias.length) throw new Error('tanpa stream');
  const th = (j.videoThumbnails || []).find(x => x.quality === 'high') || (j.videoThumbnails || [])[0];
  return {
    title: j.title,
    thumbnail: (th && abs(th.url)) || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    source: 'YouTube (Invidious)',
    author: j.author || 'YouTube',
    medias,
  };
}

async function viaYtMirrors(url, ctx) {
  const id = extractYtId(url);
  if (!id) throw new Error('ID video YouTube tidak valid');

  // Jalankan paralel beberapa instance Piped + Invidious, ambil yang paling cepat berhasil
  const tasks = [
    ...PIPED_INSTANCES.map(base => fetchPipedOne(base, id, ctx)),
    ...INVIDIOUS_INSTANCES.map(base => fetchInvidiousOne(base, id, ctx)),
  ];
  try {
    return await Promise.any(tasks);
  } catch {
    throw new Error('semua mirror publik sedang sibuk / diblokir');
  }
}

// =====================================================================
// PROVIDERS EKSISTING
// =====================================================================
async function viaYtdlp(url, ctx, opt = {}) {
  const headers = { accept: 'application/json' };
  if (SIGN_SECRET) headers['x-internal-key'] = SIGN_SECRET;
  const proto = /^localhost(?::\d+)?$|^127\.0\.0\.1(?::\d+)?$/i.test(ctx.host) ? 'http' : 'https';
  const q = `url=${encodeURIComponent(url)}${opt.playlist ? '&playlist=1' : ''}`;
  const r = await fetch(`${proto}://${ctx.host}/api/extract?${q}`, { headers, signal: ctx.t(32000) });
  const text = await r.text();
  let j = {};
  try { j = JSON.parse(text); } catch {}
  if (!r.ok) {
    if (!j.error) throw new Error(`HTTP ${r.status} — /api/extract belum ter-deploy`);
    const e = new Error(j.error); e.kind = j.kind; throw e;
  }
  if (opt.playlist) {
    if (!j.entries?.length) throw new Error('playlist kosong / tidak terbaca');
    return j;
  }
  if (!j.medias?.length) throw new Error('tidak ada media');
  return j;
}

async function viaTikwm(url, ctx) {
  const r = await fetch('https://www.tikwm.com/api/', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': UA },
    body: new URLSearchParams({ url, hd: '1' }),
    signal: ctx.t(12000),
  });
  const j = await r.json();
  if (j.code !== 0 || !j.data) throw new Error(j.msg || 'gagal');
  const d = j.data;
  const abs = u => (u && u.startsWith('/') ? 'https://www.tikwm.com' + u : u);
  const medias = [];
  if (Array.isArray(d.images) && d.images.length) {
    d.images.forEach((u, i) => medias.push({ url: u, type: 'image', extension: 'jpg', quality: 'Foto ' + (i + 1) }));
  } else {
    if (d.hdplay) medias.push({ url: abs(d.hdplay), type: 'video', extension: 'mp4', quality: 'hd_no_watermark' });
    if (d.play) medias.push({ url: abs(d.play), type: 'video', extension: 'mp4', quality: 'no_watermark' });
    if (d.wmplay) medias.push({ url: abs(d.wmplay), type: 'video', extension: 'mp4', quality: 'watermark' });
  }
  if (d.music) medias.push({ url: abs(d.music), type: 'audio', extension: 'mp3', quality: 'audio' });
  return { title: d.title, thumbnail: abs(d.cover || d.origin_cover), source: 'TikTok', author: d.author?.nickname, medias };
}

async function viaFxTwitter(url, ctx) {
  const id = new URL(url).pathname.match(/\/status(?:es)?\/(\d+)/)?.[1];
  if (!id) throw new Error('ID tweet tidak ditemukan');
  const r = await fetch('https://api.fxtwitter.com/i/status/' + id, { headers: { 'user-agent': UA }, signal: ctx.t(12000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  const t = j.tweet;
  if (!t) throw new Error('tweet tidak ditemukan');
  const medias = [];
  (t.media?.videos || []).forEach(v => {
    const variants = (v.variants || []).filter(x => /mp4/.test(x.content_type || '') && x.url);
    if (variants.length) {
      variants.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
      variants.forEach(x => medias.push({ url: x.url, type: 'video', extension: 'mp4', quality: x.bitrate ? Math.round(x.bitrate / 1000) + ' kbps' : 'mp4' }));
    } else if (v.url) {
      medias.push({ url: v.url, type: 'video', extension: 'mp4', quality: v.height ? v.height + 'p' : 'best' });
    }
  });
  (t.media?.photos || []).forEach((p, i) => medias.push({ url: p.url, type: 'image', extension: 'jpg', quality: 'Foto ' + (i + 1) }));
  if (!medias.length) throw new Error('tweet tidak berisi media');
  return {
    title: t.text ? t.text.slice(0, 120) : 'Tweet',
    thumbnail: t.media?.videos?.[0]?.thumbnail_url || t.media?.photos?.[0]?.url,
    source: 'Twitter/X', author: t.author?.name, medias,
  };
}

async function viaCobalt(url, ctx) {
  if (!COBALT_URLS.length) throw new Error('belum dikonfigurasi (COBALT_API_URL)');
  const errs = [];
  for (const base of COBALT_URLS) {
    try {
      const headers = { accept: 'application/json', 'content-type': 'application/json' };
      if (COBALT_API_KEY) headers.authorization = 'Api-Key ' + COBALT_API_KEY;
      const r = await fetch(base + '/', {
        method: 'POST', headers, signal: ctx.t(15000),
        body: JSON.stringify({ url, videoQuality: '1080', filenameStyle: 'basic' }),
      });
      const j = await r.json().catch(() => ({}));
      if (j.status === 'error') throw new Error(j.error?.code || 'error');
      let medias = [];
      if (j.status === 'tunnel' || j.status === 'redirect') {
        const audio = /\.(mp3|m4a|opus|ogg)$/i.test(j.filename || '');
        medias = [{ url: j.url, filename: j.filename, quality: 'best', type: audio ? 'audio' : 'video' }];
      } else if (j.status === 'picker') {
        medias = (j.picker || []).map((p, i) => ({ url: p.url, type: p.type === 'photo' ? 'image' : 'video', quality: (p.type === 'photo' ? 'Foto ' : 'Video ') + (i + 1) }));
        if (j.audio) medias.push({ url: j.audio, type: 'audio', extension: 'mp3', quality: 'audio' });
      }
      if (!medias.length) throw new Error('respons tidak dikenali: ' + (j.status || r.status));
      return { title: j.filename ? j.filename.replace(/\.[a-z0-9]+$/i, '') : undefined, medias };
    } catch (e) {
      errs.push(`${base}: ${e.message}`);
    }
  }
  throw new Error(errs.join(' ; '));
}

async function viaTerabox(url, ctx) {
  const r = await fetch(TERABOX_API + '?url=' + encodeURIComponent(url), { headers: { accept: 'application/json' }, signal: ctx.t(20000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  if (!j.success || !j.files?.length) throw new Error(j.error || 'tidak ada file');
  const medias = j.files.map(f => ({
    url: f.download_url || f.original_download_url,
    filename: f.file_name, quality: f.size || 'file',
    extension: (f.file_name || '').match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase(),
  })).filter(m => m.url);
  return { title: j.files.length === 1 ? j.files[0].file_name : `${j.files.length} file Terabox`, source: 'Terabox', medias };
}

async function viaDood(url, ctx) {
  const u = new URL(url);
  const code = u.pathname.match(/\/[def]\/([a-z0-9]+)/i)?.[1];
  if (!code) throw new Error('ID video tidak ditemukan di URL');
  const r = await fetch(`https://${u.hostname}/e/${code}`, {
    headers: { 'user-agent': UA, referer: `https://${u.hostname}/` }, redirect: 'follow', signal: ctx.t(12000),
  });
  const html = await r.text();
  const host = new URL(r.url).hostname;
  const pm = html.match(/\/pass_md5\/[^'"\s<>]+/);
  if (!pm) throw new Error('pass_md5 tidak ditemukan (kemungkinan diblok Cloudflare)');
  const token = html.match(/[?&]token=([a-z0-9]+)/i)?.[1] || pm[0].split('/').pop();
  const base = (await (await fetch(`https://${host}${pm[0]}`, {
    headers: { 'user-agent': UA, referer: `https://${host}/e/${code}` }, signal: ctx.t(12000),
  })).text()).trim();
  if (!/^https?:\/\//.test(base)) throw new Error('pass_md5 tidak mengembalikan URL');
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const rnd = Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  const title = (html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || 'Doodstream Video').replace(/\s*[-|].*$/, '').trim();
  const thumb = html.match(/og:image[^>]+content=["']([^"']+)/i)?.[1];
  return {
    title, thumbnail: thumb, source: 'Doodstream',
    embed: `https://${host}/e/${code}`,
    medias: [{ url: `${base}${rnd}?token=${token}&expiry=${Date.now()}`, type: 'video', extension: 'mp4', quality: 'Direct', ref: `https://${host}/` }],
  };
}

// ---------- statistik & log ----------
const KNOWN_HOSTS = ['youtube.com', 'youtu.be', 'tiktok.com', 'instagram.com', 'facebook.com', 'fb.watch', 'twitter.com', 'x.com',
  'reddit.com', 'vimeo.com', 'soundcloud.com', 'twitch.tv', 'bilibili.com', 'dailymotion.com', 'pinterest.com', 'linkedin.com',
  'rumble.com', 'telegram.org', 't.me', 'terabox.com', 'doodstream.com'];
const platformKey = h => KNOWN_HOSTS.find(d => h === d || h.endsWith('.' + d)) || (inList(h, TERABOX) ? 'terabox.com' : inList(h, DOOD) ? 'doodstream.com' : 'lainnya');
const dayKey = () => 'st:' + new Date().toISOString().slice(0, 10);

async function record(kind, host, errMsg) {
  const jobs = [store.hincr(dayKey(), kind, 35 * 86400)];
  if (kind === 'ok') jobs.push(store.hincr('stp:ok', platformKey(host)));
  if (kind === 'fail') {
    jobs.push(store.hincr('stp:fail', platformKey(host)));
    jobs.push(store.lpush('errlog', JSON.stringify({ t: Date.now(), host: String(host).slice(0, 60), msg: String(errMsg || '').slice(0, 300) }), 40));
    console.error(JSON.stringify({ level: 'error', event: 'extract_failed', host, msg: String(errMsg || '').slice(0, 300) }));
  }
  await store.settle(jobs);
}

const RATE_ALL = Number(process.env.RATE_LIMIT_PER_MIN) || 40;
const RATE_MISS = Number(process.env.RATE_LIMIT_MISS_PER_MIN) || 15;
const CACHE_TTL = Number(process.env.CACHE_TTL) || 480;

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const q = req.method === 'POST' ? (req.body || {}) : (req.query || {});
  const input = q.url;
  if (!input) return res.status(400).json({ error: 'Parameter url diperlukan' });
  const wantPlaylist = String(q.playlist || '') === '1';
  const fresh = String(q.fresh || '') === '1';

  let url;
  try {
    url = cleanUrl(input);
    if (!/^https?:$/.test(new URL(url).protocol)) throw new Error('bad protocol');
  } catch {
    return res.status(400).json({ error: 'URL tidak valid' });
  }

  const tooMany = async (rl) => {
    await record('rl');
    res.setHeader('Retry-After', String(rl.retryAfter));
    return res.status(429).json({ error: `Terlalu banyak permintaan. Coba lagi dalam ${rl.retryAfter} detik.`, retryAfter: rl.retryAfter });
  };

  const ip = store.clientIp(req);
  const rlAll = await store.rateLimit('get:' + ip, RATE_ALL, 60);
  if (!rlAll.ok) return tooMany(rlAll);

  const deadline = Date.now() + 54000;
  url = await resolveShort(url);
  const h = hostOf(url);

  const blocked = (process.env.BLOCKED_HOSTS || '').split(',').map(x => x.trim().toLowerCase().replace(/^www\./, '')).filter(Boolean);
  if (blocked.some(d => h === d || h.endsWith('.' + d))) {
    return res.status(451).json({ error: 'Situs ini tidak dapat diproses oleh VaultDL (diblokir atas permintaan pemegang hak).' });
  }

  const cacheKey = 'c:v3:' + (wantPlaylist ? 'p:' : '') + store.sha1(url);
  if (!fresh) {
    const hit = await store.getJSON(cacheKey);
    if (hit) {
      await record('cache');
      return res.status(200).json({ ...hit, cached: true });
    }
  }

  const rlMiss = await store.rateLimit('getmiss:' + ip, RATE_MISS, 60);
  if (!rlMiss.ok) return tooMany(rlMiss);

  const ctx = {
    host: ((req.headers || {})['x-forwarded-host'] || (req.headers || {}).host || '').split(',')[0].trim(),
    t: ms => AbortSignal.timeout(Math.max(1500, Math.min(ms, deadline - Date.now() - 800))),
  };

  // ---- mode playlist: yt-dlp ----
  if (wantPlaylist) {
    try {
      const out = await viaYtdlp(url, ctx, { playlist: true });
      const payload = { playlist: true, title: out.title || 'Playlist', source: out.source || null, count: out.entries.length, entries: out.entries.slice(0, 30) };
      await store.settle([store.setJSON(cacheKey, payload, CACHE_TTL), record('ok', h)]);
      return res.status(200).json(payload);
    } catch (e) {
      await record('fail', h, 'playlist: ' + e.message);
      return res.status(502).json({ error: 'Gagal membaca playlist', hint: 'Tempel link video satu per satu jika playlist bersifat privat/mix.', details: [e.message] });
    }
  }

  const isYt = inList(h, YOUTUBE) && !!extractYtId(url);
  const chain = [];
  if (inList(h, TERABOX)) chain.push(['terabox', viaTerabox]);
  else if (inList(h, DOOD) || /^dood\.[a-z]{2,6}$/.test(h)) chain.push(['dood', viaDood]);
  else if (inList(h, TIKTOK)) chain.push(['tikwm', viaTikwm]);
  else if (inList(h, TWITTER)) chain.push(['fxtwitter', viaFxTwitter]);
  else if (isYt) chain.push(['yt-innertube', viaYtInnerTube]);

  chain.push(['yt-dlp', viaYtdlp]);
  if (isYt) chain.push(['yt-mirrors', viaYtMirrors]);
  chain.push(['cobalt', viaCobalt]);

  const errors = [];
  const kinds = [];
  for (const [name, fn] of chain) {
    if (deadline - Date.now() < 3000) { errors.push(`${name}: dilewati (waktu habis)`); continue; }
    if (name === 'cobalt' && !COBALT_URLS.length) { errors.push('cobalt: tidak dikonfigurasi (opsional)'); continue; }
    try {
      let out;
      for (let k = 0; ; k++) {
        try { out = await fn(url, ctx); break; }
        catch (e) {
          // Untuk YouTube, jangan buang waktu retry yt-dlp agar cepat lanjut ke yt-mirrors/cobalt
          const maxRetry = isYt ? 0 : 1;
          const again = name === 'yt-dlp' && ['bot_check', 'login_required', 'no_formats'].includes(e.kind)
            && k < maxRetry && deadline - Date.now() > 22000;
          if (!again) throw e;
          await new Promise(r => setTimeout(r, 500 * (k + 1)));
        }
      }
      const medias = (out.medias || []).map(normMedia).filter(Boolean);
      if (!medias.length) throw new Error('media kosong');
      const title = out.title || 'Video';
      const payload = {
        title,
        thumbnail: out.thumbnail || null,
        source: out.source || null,
        author: out.author || null,
        embed: out.embed || null,
        provider: name,
        medias: medias.map(m => ({
          type: m.type, extension: m.extension, quality: m.quality,
          size: m.size, filename: m.filename,
          url: m.url,
          hls: ['m3u8', 'mpd'].includes(m.extension),
          dl: dlLink(m, title),
        })),
      };
      await store.settle([store.setJSON(cacheKey, payload, CACHE_TTL), record('ok', h)]);
      return res.status(200).json(payload);
    } catch (e) {
      if (e.kind) kinds.push(e.kind);
      errors.push(`${name}: ${e.message}`);
    }
  }

  await record('fail', h, errors.filter(x => !/tidak dikonfigurasi|dilewati/.test(x)).join(' | '));

  let hint = 'Pastikan video publik (bukan privat / terhapus) lalu coba lagi.';
  if (kinds.includes('bot_check') || kinds.includes('login_required')) {
    hint = 'IP server diblokir sementara. Coba klik "Coba Lagi", atau perbarui YTDLP_COOKIES_B64 (dari Incognito) / isi YTDLP_PROXY di Vercel.';
  } else if (kinds.includes('blocked')) {
    hint = 'Situs menolak IP server (HTTP 412). Untuk Bilibili: isi BILI_COOKIES_B64 atau YTDLP_PROXY lalu redeploy.';
  } else if (kinds.includes('no_formats')) {
    hint = 'Platform tidak mengembalikan daftar format. Pastikan bin/qjs ikut ter-deploy dan requirements.txt berisi yt-dlp[default].';
  } else if (kinds.includes('unavailable')) {
    hint = 'Video privat, dihapus, atau dibatasi wilayah.';
  }

  return res.status(502).json({
    error: 'Semua provider gagal mengambil video ini',
    hint,
    details: errors,
  });
};
