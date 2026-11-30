"""
api/extract.py — Ekstraktor berbasis yt-dlp (open source, 1000+ situs), Vercel Python function.
Dipanggil INTERNAL oleh /api/get (tidak dipanggil langsung oleh browser).

GET /api/extract?url=<video url>[&playlist=1]
  -> 200 {title, thumbnail, source, author, duration, medias:[{url,type,extension,quality,size,ref}]}
     (type: video | audio | image | subtitle)
  -> 200 (playlist=1) {playlist:true, title, source, entries:[{title,url,thumbnail,duration}]}
  -> 4xx/5xx {error, kind}

ENV (semua opsional):
  SIGN_SECRET        bila di-set, request harus membawa header x-internal-key yang sama
  YTDLP_COOKIES_B64  isi cookies.txt (format Netscape) di-encode base64 — untuk YouTube/Instagram
  YTDLP_COOKIES      alternatif: isi cookies.txt mentah
  YTDLP_PROXY        mis. http://user:pass@host:port — proxy residential bila IP Vercel diblok
  YTDLP_PO_TOKEN     opsional: PO token YouTube (mis. web.gvs+XXX atau mweb.gvs+XXX, pisah koma)
  BILI_COOKIES_B64   opsional: cookies Bilibili base64
"""
import base64
import json
import os
import re
import shutil
import time
import uuid
from http.server import BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

import yt_dlp

SECRET = os.environ.get("SIGN_SECRET", "")
IMG_EXT = {"jpg", "jpeg", "png", "webp", "gif"}
ANSI = re.compile(r"\x1b\[[0-9;]*m")
YT_HOSTS = ("youtube.com", "youtu.be", "youtube-nocookie.com")


def is_youtube_host(host):
    h = (host or "").lower().lstrip("www.")
    return any(h == d or h.endswith("." + d) for d in YT_HOSTS)


def cookie_file():
    text = ""
    b64 = os.environ.get("YTDLP_COOKIES_B64", "").strip()
    if b64:
        try:
            text = base64.b64decode(b64).decode("utf-8", "ignore")
        except Exception:
            text = ""
    if not text:
        text = os.environ.get("YTDLP_COOKIES", "")
        if "\\n" in text and "\n" not in text:
            text = text.replace("\\n", "\n")
    if not text.strip():
        return None
    # Tulis file baru per request agar yt-dlp tidak merusak cookies lintas eksekusi warm lambda
    path = f"/tmp/yt_cookies_{uuid.uuid4().hex[:8]}.txt"
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)
    return path


def cleanup_file(path):
    if path and path.startswith("/tmp/yt_cookies_"):
        try:
            os.remove(path)
        except Exception:
            pass


def bili_cookie_file():
    text = ""
    b64 = os.environ.get("BILI_COOKIES_B64", "").strip()
    if b64:
        try:
            text = base64.b64decode(b64).decode("utf-8", "ignore")
        except Exception:
            text = ""
    if not text.strip():
        row = lambda n, v: "\t".join([".bilibili.com", "TRUE", "/", "FALSE", "2147483647", n, v])
        text = (
            "# Netscape HTTP Cookie File\n"
            + row("buvid3", f"{uuid.uuid4()}infoc") + "\n"
            + row("b_nut", str(int(time.time()))) + "\n"
        )
    path = "/tmp/bili_cookies.txt"
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)
    return path


def js_runtime_opts():
    """Pakai binary QuickJS-ng di bin/qjs (ikut ter-deploy), disalin ke /tmp agar bisa dieksekusi."""
    here = os.path.dirname(os.path.abspath(__file__))
    src = next(
        (p for p in (os.path.join(here, "..", "bin", "qjs"), "/var/task/bin/qjs") if os.path.isfile(p)),
        None,
    )
    if not src:
        return {}
    dst = "/tmp/qjs"
    try:
        if not os.path.isfile(dst) or os.path.getsize(dst) != os.path.getsize(src):
            shutil.copyfile(src, dst)
        os.chmod(dst, 0o755)
    except Exception:
        return {}
    return {"js_runtimes": {"quickjs": {"path": dst}}}


def cookie_report():
    """Diagnosa singkat: jumlah cookie, domain YouTube, tanda login, status kadaluarsa, JS runtime."""
    p = None
    try:
        p = cookie_file()
        js = "quickjs siap" if js_runtime_opts() else "TIDAK ADA (bin/qjs)"
        proxy_st = "aktif" if os.environ.get("YTDLP_PROXY") else "tidak"
        if not p:
            return f"cookies: kosong; JS runtime: {js}; proxy: {proxy_st}"
        names = set()
        yt_count = 0
        now = int(time.time())
        expired = 0
        for ln in open(p, encoding="utf-8", errors="ignore").read().splitlines():
            raw = ln[len("#HttpOnly_"):] if ln.startswith("#HttpOnly_") else ln
            if not raw.strip() or raw.startswith("#"):
                continue
            parts = raw.split("\t")
            if len(parts) >= 7:
                dom, name = parts[0].lower(), parts[5]
                names.add(name)
                if "youtube.com" in dom:
                    yt_count += 1
                    try:
                        exp = int(parts[4])
                        if 0 < exp < now:
                            expired += 1
                    except Exception:
                        pass
        login = names & {"SAPISID", "__Secure-3PSID", "__Secure-1PSID", "SID", "LOGIN_INFO"}
        state = "ada" if login else "TIDAK ADA"
        exp_note = f", {expired} expired" if expired else ""
        return f"cookies: {len(names)} (YT:{yt_count}{exp_note}), login: {state}; JS: {js}; proxy: {proxy_st}"
    except Exception as e:
        return f"cookies: gagal diperiksa ({str(e)[:60]})"
    finally:
        cleanup_file(p)


def human(n):
    if not n:
        return ""
    n = float(n)
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024 or unit == "GB":
            return f"{n:.0f} {unit}" if unit == "B" else f"{n:.1f} {unit}"
        n /= 1024
    return ""


def classify(f):
    """-> 'image' | 'prog' | 'vonly' | 'aonly' | 'hls' | None"""
    url = f.get("url")
    if not url:
        return None
    proto = (f.get("protocol") or "").lower()
    ext = (f.get("ext") or "").lower()
    if proto.startswith("m3u8"):
        return "hls"
    if proto not in ("https", "http", ""):
        return None
    vc, ac = f.get("vcodec"), f.get("acodec")
    if ext in IMG_EXT and vc in (None, "none") and ac in (None, "none"):
        return "image"
    if (f.get("format_note") or "").lower() == "storyboard":
        return None
    has_v = vc not in (None, "none")
    has_a = ac not in (None, "none")
    if has_v and has_a:
        return "prog"
    if has_v:
        return "vonly"
    if has_a:
        return "aonly"
    # Beberapa ekstraktor non-YouTube tidak mengisi vcodec/acodec tapi tetap video MP4
    if vc is None and ac is None and ext in ("mp4", "webm", "mkv", "mov"):
        return "prog"
    return None


def ref_of(f):
    h = f.get("http_headers") or {}
    return h.get("Referer") or h.get("referer")


def media(f, mtype, quality, size_note=""):
    size = human(f.get("filesize") or f.get("filesize_approx"))
    note = " · ".join(x for x in (size_note, size) if x)
    return {
        "url": f["url"],
        "type": mtype,
        "extension": (f.get("ext") or "").lower() or ("mp3" if mtype == "audio" else "mp4"),
        "quality": quality,
        "size": note or None,
        "ref": ref_of(f),
    }


def height_label(f):
    h = f.get("height")
    if h:
        fps = f.get("fps")
        return f"{h}p{int(fps)}" if fps and fps > 30 else f"{h}p"
    return f.get("format_note") or f.get("resolution") or "best"


def codec_rank(f):
    vc = (f.get("vcodec") or "").lower()
    if vc.startswith("avc1") or "h264" in vc:
        return 3
    if vc.startswith("vp9") or vc.startswith("vp09"):
        return 2
    if vc.startswith("av01"):
        return 1
    return 0


def medias_from(info, tag=""):
    fmts = info.get("formats") or []
    if not fmts and info.get("url"):
        fmts = [info]
    groups = {"image": [], "prog": [], "vonly": [], "aonly": [], "hls": []}
    for f in fmts:
        c = classify(f)
        if c:
            groups[c].append(f)

    out = []
    sfx = f" {tag}" if tag else ""

    # 1. Video + audio (siap pakai) — satu terbaik per resolusi/ext
    best = {}
    for f in groups["prog"]:
        key = (f.get("height") or 0, (f.get("ext") or "").lower())
        if key not in best or (f.get("tbr") or 0) > (best[key].get("tbr") or 0):
            best[key] = f
    prog = sorted(best.values(), key=lambda f: (f.get("height") or 0, f.get("tbr") or 0), reverse=True)[:6]
    for f in prog:
        out.append(media(f, "video", height_label(f) + sfx))
    top_prog_h = max([f.get("height") or 0 for f in prog], default=0)

    # 2. Video-only resolusi lebih tinggi (prioritaskan MP4 H.264/avc1 agar aman digabung di HP)
    vbest = {}
    for f in groups["vonly"]:
        h = f.get("height") or 0
        if h <= top_prog_h and top_prog_h >= 720:
            continue
        if h < 480 and top_prog_h > 0:
            continue
        cur = vbest.get(h)
        score = (str(f.get("ext")) == "mp4", codec_rank(f), f.get("tbr") or 0)
        cur_score = (str(cur.get("ext")) == "mp4", codec_rank(cur), cur.get("tbr") or 0) if cur else None
        if not cur or score > cur_score:
            vbest[h] = f
    for h in sorted(vbest, reverse=True)[:4]:
        out.append(media(vbest[h], "video", height_label(vbest[h]) + sfx, "tanpa audio"))

    # 3. Audio-only: m4a terbaik + format lain terbaik
    abest = {}
    for f in groups["aonly"]:
        ext = (f.get("ext") or "").lower()
        if ext not in abest or (f.get("abr") or f.get("tbr") or 0) > (abest[ext].get("abr") or abest[ext].get("tbr") or 0):
            abest[ext] = f
    for ext in sorted(abest, key=lambda e: e != "m4a")[:2]:
        f = abest[ext]
        abr = f.get("abr") or f.get("tbr")
        out.append(media(f, "audio", (f"{int(abr)}kbps" if abr else "audio") + sfx))

    for f in groups["image"][:1] if tag else groups["image"][:10]:
        out.append(media(f, "image", "Foto" + (sfx or "")))

    # 4. Fallback: playlist HLS (hanya bila tidak ada format langsung)
    if not out and groups["hls"]:
        for f in sorted(groups["hls"], key=lambda f: f.get("height") or 0, reverse=True)[:3]:
            m = media(f, "video", height_label(f) + sfx)
            m["extension"] = "m3u8"
            out.append(m)
    return out


LANG_PREF = ["id", "en"]
SUB_EXT_PREF = ["srt", "vtt", "ttml"]


def pick_sub(fmts):
    by = {(f.get("ext") or "").lower(): f for f in fmts if f.get("url")}
    for e in SUB_EXT_PREF:
        if e in by:
            return by[e]
    return next(iter(by.values()), None)


def subtitle_medias(info):
    out = []
    subs = {k: v for k, v in (info.get("subtitles") or {}).items() if k != "live_chat" and v}
    auto = {k: v for k, v in (info.get("automatic_captions") or {}).items() if v}

    def order(k):
        base = k.split("-")[0].lower()
        return (0 if base in LANG_PREF else 1, LANG_PREF.index(base) if base in LANG_PREF else 99, k)

    for lang in sorted(subs, key=order)[:6]:
        f = pick_sub(subs[lang])
        if f:
            out.append({
                "url": f["url"], "type": "subtitle",
                "extension": (f.get("ext") or "vtt").lower(),
                "quality": lang.upper(), "size": f.get("name"), "ref": ref_of(f),
            })
    for lang in LANG_PREF:
        if lang in subs:
            continue
        cand = auto.get(lang) or auto.get(lang + "-orig")
        f = pick_sub(cand) if cand else None
        if f:
            out.append({
                "url": f["url"], "type": "subtitle",
                "extension": (f.get("ext") or "vtt").lower(),
                "quality": lang.upper() + " (auto)", "size": None, "ref": ref_of(f),
            })
    return out


def thumbnail_media(info):
    thumbs = [t for t in (info.get("thumbnails") or []) if t.get("url")]
    if not thumbs:
        return None

    def score(t):
        url = t["url"].lower().split("?")[0]
        fmt = 1 if url.endswith((".jpg", ".jpeg", ".png")) else 0
        return (fmt, (t.get("width") or 0) * (t.get("height") or 0), t.get("preference") or 0)

    best = max(thumbs, key=score)
    ext = best["url"].lower().split("?")[0].rsplit(".", 1)[-1]
    if ext not in IMG_EXT:
        ext = "jpg"
    w, h = best.get("width"), best.get("height")
    return {
        "url": best["url"], "type": "image", "extension": ext,
        "quality": "Thumbnail HD" + (f" {w}x{h}" if w and h else ""), "size": None, "ref": None,
    }


def playlist_info(url):
    opts = {
        "quiet": True, "no_warnings": True, "skip_download": True,
        "extract_flat": "in_playlist", "playlistend": 25,
        "socket_timeout": 15, "cachedir": "/tmp/yt-dlp-cache", "retries": 1,
    }
    ck = cookie_file()
    if ck:
        opts["cookiefile"] = ck
    if os.environ.get("YTDLP_PROXY"):
        opts["proxy"] = os.environ["YTDLP_PROXY"]
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(url, download=False)
    finally:
        cleanup_file(ck)
    entries = []
    for e in (info or {}).get("entries") or []:
        if not e:
            continue
        link = e.get("webpage_url") or e.get("url") or ""
        if not link.startswith("http"):
            if (e.get("ie_key") or "").lower() == "youtube" and e.get("id"):
                link = "https://www.youtube.com/watch?v=" + e["id"]
            else:
                continue
        thumbs = e.get("thumbnails") or []
        entries.append({
            "title": (e.get("title") or "Video")[:120],
            "url": link,
            "thumbnail": e.get("thumbnail") or (thumbs[-1].get("url") if thumbs else None),
            "duration": e.get("duration"),
        })
    if not entries:
        raise ValueError("playlist kosong / tidak didukung")
    return {
        "playlist": True,
        "title": (info.get("title") or "Playlist")[:150],
        "source": info.get("extractor_key") or info.get("extractor"),
        "entries": entries,
    }


def is_yt_retryable(e):
    low = ANSI.sub("", str(e)).lower()
    return any(k in low for k in (
        "confirm you",
        "not a bot",
        "sign in",
        "requested format is not available",
        "only images are available",
        "po token",
        "http error 403",
        "unable to extract",
        "tidak ada format",
    ))


def yt_extractor_args(clients):
    yt_args = {"player_client": clients}
    po_raw = os.environ.get("YTDLP_PO_TOKEN", "").strip()
    if po_raw:
        tokens = [t.strip() for t in po_raw.split(",") if t.strip()]
        if tokens:
            yt_args["po_token"] = tokens
    return {"youtube": yt_args}


def extract(url):
    base_opts = {
        "quiet": True,
        "no_warnings": True,
        "skip_download": True,
        "noplaylist": True,
        "socket_timeout": 12,
        "cachedir": "/tmp/yt-dlp-cache",
        "retries": 1,
        "extractor_retries": 1,
    }
    base_opts.update(js_runtime_opts())
    if os.environ.get("YTDLP_PROXY"):
        base_opts["proxy"] = os.environ["YTDLP_PROXY"]

    host = (urlparse(url).hostname or "").lower()
    is_yt = is_youtube_host(host)
    is_bili = host == "b23.tv" or host.endswith(("bilibili.com", "bilibili.tv"))
    ck = bili_cookie_file() if is_bili else cookie_file()

    def run_once(o):
        with yt_dlp.YoutubeDL(o) as ydl:
            return ydl.extract_info(url, download=False)

    started = time.time()
    info = None
    last_err = None

    try:
        if is_yt:
            # Susun strategi client YouTube:
            # 1) Jika ada cookies: coba TV/Web Safari dengan cookies, lalu MWEB dengan cookies
            # 2) PENTING: selalu sediakan fallback TANPA cookies (android_vr / tv_embedded / ios),
            #    karena cookies yang ter-rotasi di browser utama justru memicu bot_check!
            strategies = []
            if ck:
                strategies.append((True, ["tv", "web_safari", "web"]))
                strategies.append((True, ["mweb", "tv_simply"]))
            strategies.append((False, ["android_vr", "tv_embedded"]))
            strategies.append((False, ["ios", "web_creator"]))
            if not ck:
                strategies.append((False, ["mweb", "web"]))

            for use_ck, clients in strategies:
                if time.time() - started > 26:
                    break
                o = dict(base_opts)
                if use_ck and ck:
                    o["cookiefile"] = ck
                o["extractor_args"] = yt_extractor_args(clients)
                try:
                    cand = run_once(o)
                    if cand:
                        cand_medias = medias_from(cand) if not cand.get("entries") else [1]
                        if cand_medias:
                            info = cand
                            break
                        last_err = ValueError("tidak ada format yang bisa diunduh langsung")
                except Exception as e:
                    last_err = e
                    if not is_yt_retryable(e):
                        raise
                    continue

            if info is None:
                raise last_err or ValueError("yt-dlp tidak mengembalikan format YouTube")
        else:
            o = dict(base_opts)
            if ck:
                o["cookiefile"] = ck
            info = run_once(o)
    finally:
        cleanup_file(ck)

    if not info:
        raise ValueError("yt-dlp tidak mengembalikan data")

    medias = []
    if info.get("entries"):
        for i, e in enumerate([x for x in info["entries"] if x][:10], 1):
            medias.extend(medias_from(e, f"#{i}"))
    else:
        medias = medias_from(info)

    if not medias:
        raise ValueError("tidak ada format yang bisa diunduh langsung")

    first = info if not info.get("entries") else next((x for x in info["entries"] if x), {})

    if not info.get("entries"):
        has_av = any(m["type"] in ("video", "audio") for m in medias)
        if has_av:
            th = thumbnail_media(info)
            if th:
                medias.append(th)
            medias.extend(subtitle_medias(info))
    return {
        "title": (info.get("title") or first.get("title") or "Video")[:150],
        "thumbnail": info.get("thumbnail") or first.get("thumbnail"),
        "source": info.get("extractor_key") or info.get("extractor"),
        "author": info.get("uploader") or info.get("channel") or first.get("uploader"),
        "duration": info.get("duration"),
        "medias": medias,
    }


def explain(msg):
    m = ANSI.sub("", str(msg)).replace("ERROR: ", "").strip()
    low = m.lower()
    if ("confirm you" in low and "bot" in low) or "not a bot" in low:
        return "bot_check", "YouTube memblokir IP server (bot check). Perbarui YTDLP_COOKIES_B64 (export via Incognito), atau isi YTDLP_PROXY / COBALT_API_URL."
    if "requested format is not available" in low or "only images are available" in low or "tidak ada format" in low:
        return "no_formats", "YouTube tidak memberi daftar format video. Pastikan bin/qjs ter-deploy dan requirements.txt memakai yt-dlp[default] versi terbaru."
    if "412" in low and ("precondition" in low or "bilibili" in low):
        return "blocked", "Bilibili menolak IP server (HTTP 412). Isi BILI_COOKIES_B64 atau YTDLP_PROXY."
    if "login" in low or "empty media response" in low or "rate-limit" in low or "cookies" in low:
        return "login_required", "Platform meminta login / membatasi IP server. Isi YTDLP_COOKIES_B64 atau gunakan proxy."
    if "private" in low or "unavailable" in low or "not available" in low or "removed" in low:
        return "unavailable", "Video privat / dihapus / dibatasi wilayah. " + m[:160]
    if "unsupported url" in low:
        return "unsupported", "URL ini tidak didukung yt-dlp."
    return "error", m[:300]


class handler(BaseHTTPRequestHandler):
    def _send(self, status, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if SECRET and self.headers.get("x-internal-key", "") != SECRET:
            return self._send(403, {"error": "forbidden", "kind": "forbidden"})
        qs = parse_qs(urlparse(self.path).query)
        url = (qs.get("url") or [""])[0]
        if not re.match(r"^https?://", url or ""):
            return self._send(400, {"error": "URL tidak valid", "kind": "bad_request"})
        try:
            if (qs.get("playlist") or [""])[0] == "1":
                return self._send(200, playlist_info(url))
            return self._send(200, extract(url))
        except Exception as e:
            kind, msg = explain(e)
            if kind in ("bot_check", "login_required", "no_formats"):
                msg += " [" + cookie_report() + "]"
            elif kind == "blocked":
                msg += (
                    " [cookies Bilibili: "
                    + ("akun login" if os.environ.get("BILI_COOKIES_B64") else "anonim")
                    + "; proxy: "
                    + ("ya" if os.environ.get("YTDLP_PROXY") else "tidak")
                    + "]"
                )
            return self._send(502, {"error": msg, "kind": kind})
