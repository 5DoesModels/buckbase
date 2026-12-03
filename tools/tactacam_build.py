#!/usr/bin/env python3
"""Turn reveal_cli output into data/tactacam/sync.json + small thumbnails that BuckBase reads.

Inputs (from the GitHub Action):
  raw/status.json   `reveal status --json`
  raw/export.json   `reveal export --format json`   (photo id, camera, time, tags, weather)
  raw/dl/**/manifest.csv + JPEGs   `reveal download --new`
Output:
  <out>/sync.json   cameras + every photo record ever seen (merged with the previous file)
  <out>/thumbs/     re-encoded JPEGs (EXIF and GPS stripped), kept for --keep-days
"""
import argparse, csv, json, re, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError:  # thumbnails are optional; metadata still syncs
    Image = None

WX = {"temperature": "temp", "wind_direction": "windDir", "wind_degrees": "windDeg", "wind_speed": "wind",
      "wind_gust": "gust", "pressure": "pressure", "pressure_tendency": "pressureTrend", "moon_phase": "moon",
      "weather": "sky"}


def safe(pid: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]", "_", pid)[:120]


def when(s: str):
    try:
        return datetime.fromisoformat(s) if s else None
    except ValueError:
        return None


def load_json(p: Path, default):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default="raw")
    ap.add_argument("--out", default="data/tactacam")
    ap.add_argument("--keep-days", type=int, default=120)
    ap.add_argument("--size", type=int, default=512)
    a = ap.parse_args(argv)
    raw, out = Path(a.raw), Path(a.out)
    thumbs = out / "thumbs"
    thumbs.mkdir(parents=True, exist_ok=True)

    prev = load_json(out / "sync.json", {})
    photos = {p["id"]: p for p in prev.get("photos", []) if p.get("id")}

    for r in load_json(raw / "export.json", []):
        pid = str(r.get("photo_id") or "")
        if not pid:
            continue
        rec = photos.get(pid, {"id": pid, "thumb": None})
        rec.update({
            "camId": str(r.get("camera_id", "")), "camera": r.get("camera_name", ""),
            "taken": r.get("taken_local", ""), "uploaded": r.get("uploaded_local", ""),
            "type": r.get("photo_type", ""), "video": bool(r.get("video_id")),
            "tags": [t for t in str(r.get("tags", "")).split("|") if t],
            "wx": {k2: r.get(k1) for k1, k2 in WX.items() if r.get(k1) not in (None, "")},
        })
        photos[pid] = rec

    made = 0
    for man in (raw / "dl").rglob("manifest.csv"):
        with open(man, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                pid, src = str(row.get("photo_id") or ""), man.parent / (row.get("file") or "")
                if not pid or not src.is_file():
                    continue
                rec = photos.setdefault(pid, {"id": pid, "camId": str(row.get("camera_id", "")),
                                              "camera": row.get("camera_name", ""), "taken": row.get("taken_local", ""),
                                              "tags": [], "wx": {}, "thumb": None})
                name = f"{safe(pid)}.jpg"
                if Image is not None and not (thumbs / name).exists():
                    try:
                        with Image.open(src) as im:
                            im = ImageOps.exif_transpose(im).convert("RGB")
                            im.thumbnail((a.size, a.size))
                            im.save(thumbs / name, "JPEG", quality=68, optimize=True, progressive=True)  # no EXIF → no GPS
                        made += 1
                    except OSError as e:
                        print(f"skip {src.name}: {e}", file=sys.stderr)
                        continue
                if (thumbs / name).exists():
                    rec["thumb"] = f"thumbs/{name}"

    cutoff = datetime.now(timezone.utc) - timedelta(days=a.keep_days)
    keep = set()
    for rec in photos.values():
        t = when(rec.get("taken", ""))
        if rec.get("thumb") and t and t.astimezone(timezone.utc) < cutoff:
            (out / rec["thumb"]).unlink(missing_ok=True)
            rec["thumb"] = None
        if rec.get("thumb"):
            keep.add(Path(rec["thumb"]).name)
    for f in thumbs.glob("*.jpg"):
        if f.name not in keep:
            f.unlink()

    cams = []
    for s in load_json(raw / "status.json", []):
        cams.append({"id": str(s.get("camera_id", "")), "name": s.get("camera", ""), "battery": s.get("battery"),
                     "signal": s.get("signal"), "signalPct": s.get("signal_percent"), "signalLabel": s.get("signal_label"),
                     "sdUsed": s.get("sd_used_percent"), "lastCheckin": s.get("last_checkin"),
                     "hoursSince": s.get("hours_since_checkin"), "power": s.get("power_source"),
                     "hardware": s.get("hardware"), "warnings": s.get("warnings") or []})
    if not cams:
        cams = prev.get("cameras", [])

    ordered = sorted(photos.values(), key=lambda r: r.get("taken") or "", reverse=True)
    doc = {"version": 1, "source": "reveal_cli", "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
           "cameras": cams, "photos": ordered}
    (out / "sync.json").write_text(json.dumps(doc, separators=(",", ":")), encoding="utf-8")
    print(f"{len(ordered)} photos ({made} new thumbnails), {len(cams)} cameras")
    return 0


if __name__ == "__main__":
    sys.exit(main())
