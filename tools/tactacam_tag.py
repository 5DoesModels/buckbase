#!/usr/bin/env python3
"""Free AI tags for Tactacam photos.

Runs Google's open-source SpeciesNet (MegaDetector finds animals, people and vehicles;
a species classifier names the animal) on the small thumbnails in data/tactacam/thumbs.
Writes data/tactacam/ai.json, which BuckBase reads alongside sync.json.

- Photos already tagged are skipped, newest photos first.
- Works in chunks and saves after each chunk, so a time limit never loses work.
- No photo leaves GitHub's runner. No paid services.

Usage: python tools/tactacam_tag.py --data data/tactacam --max 900 --minutes 45
"""
import argparse, json, os, shutil, subprocess, sys, tempfile, time
from collections import Counter, defaultdict
from datetime import datetime, timezone

# SpeciesNet label (last field of its taxonomy string) -> BuckBase species
SPECIES = {
    "white-tailed deer": "Deer", "odocoileus species": "Deer", "cervidae family": "Deer", "mule deer": "Deer",
    "wild boar": "Hog", "suidae family": "Hog", "domestic pig": "Hog", "sus species": "Hog",
    "wild turkey": "Turkey", "meleagris species": "Turkey", "galliformes order": "Turkey", "phasianidae family": "Turkey",
    "coyote": "Coyote", "canis species": "Coyote", "red fox": "Fox", "gray fox": "Fox", "vulpes species": "Fox",
    "northern raccoon": "Raccoon", "raccoon": "Raccoon", "procyon species": "Raccoon",
    "bobcat": "Bobcat", "lynx species": "Bobcat", "american black bear": "Bear", "ursidae family": "Bear",
    "nine-banded armadillo": "Armadillo", "virginia opossum": "Opossum",
    "eastern gray squirrel": "Squirrel", "fox squirrel": "Squirrel", "sciuridae family": "Squirrel",
    "eastern cottontail": "Rabbit", "sylvilagus species": "Rabbit", "leporidae family": "Rabbit",
    "domestic dog": "Dog", "domestic cat": "Cat", "domestic horse": "Horse",
    # On this camp's cameras the model calls black feral hogs "cattle" or "peccary" — they're hogs.
    "domestic cattle": "Hog", "bovidae family": "Hog", "peccary family": "Hog", "tayassuidae family": "Hog", "collared peccary": "Hog",
    "canidae family": "Coyote", "canine family": "Coyote", "sciurus species": "Squirrel", "procyonidae family": "Raccoon",
    "human": "People", "vehicle": "People",
}
GENERIC = {"animal", "mammal", "artiodactyla order", "no cv result", "carnivorous mammal"}
DET_MIN = 0.25       # detector confidence to count something as present
COUNT_MIN = 0.5      # confidence to count an individual animal


def label_of(det):
    pc = det.get("processed_classification") or {}
    name = str(pc.get("class", "")).split(";")[-1].strip().lower()
    if det.get("label") in ("human", "vehicle"):
        return "People", float(det.get("conf", 0))
    if name in SPECIES:
        return SPECIES[name], float(pc.get("score", det.get("conf", 0)))
    if name == "blank":
        return None, 0.0
    if name.startswith("aves") or "bird" in name:
        return "Bird", float(pc.get("score", 0))
    if name in GENERIC or not name:
        return "Animal", float(det.get("conf", 0))
    return name.title(), float(pc.get("score", 0))  # some other named species


def summarize(pred):
    """One SpeciesNet prediction -> compact BuckBase tag."""
    dets = [d for d in pred.get("detections", []) if float(d.get("conf", 0)) >= DET_MIN]
    if not dets:
        return {"s": "Empty", "n": 0, "c": 0.9, "u": 0}
    score, counts = defaultdict(float), Counter()
    for d in dets:
        sp, c = label_of(d)
        if not sp:
            continue
        score[sp] += float(d.get("conf", 0)) * max(c, 0.3)
        if float(d.get("conf", 0)) >= COUNT_MIN:
            counts[sp] += 1
    if not score:
        return {"s": "Empty", "n": 0, "c": 0.6, "u": 1}
    named = {k: v for k, v in score.items() if k != "Animal"}
    top = max(named or score, key=lambda k: (named or score)[k])
    # Unnamed "animal" boxes in a photo where we named something are most likely the same kind.
    n = counts[top] + (counts["Animal"] if named and top != "People" else 0)
    conf = max(label_of(d)[1] for d in dets if label_of(d)[0] == top) if top != "Animal" else max(float(d["conf"]) for d in dets)
    unsure = int(top == "Animal" or conf < 0.7)
    out = {"s": top, "n": max(1, n), "c": round(conf, 2), "u": unsure}
    others = {k: v for k, v in counts.items() if k not in (top, "Animal") and v}
    if others:
        out["o"] = dict(others)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="data/tactacam")
    ap.add_argument("--max", type=int, default=900, help="most photos to tag this run")
    ap.add_argument("--minutes", type=float, default=45, help="stop starting new chunks after this long")
    ap.add_argument("--chunk", type=int, default=150)
    ap.add_argument("--country", default=os.environ.get("TAG_COUNTRY") or "USA")
    ap.add_argument("--region", default=os.environ.get("TAG_REGION") or "LA")
    a = ap.parse_args()
    t0 = time.time()

    sync = json.load(open(os.path.join(a.data, "sync.json")))
    ai_path = os.path.join(a.data, "ai.json")
    ai = json.load(open(ai_path)) if os.path.exists(ai_path) else {"photos": {}}
    tags = ai.get("photos", {})
    live = {p["id"] for p in sync.get("photos", [])}
    tags = {k: v for k, v in tags.items() if k in live}  # forget photos that aged out

    todo = [p for p in sorted(sync.get("photos", []), key=lambda p: p.get("taken", ""), reverse=True)
            if p.get("thumb") and p["id"] not in tags and os.path.exists(os.path.join(a.data, p["thumb"]))][: a.max]
    print(f"{len(tags)} already tagged, {len(todo)} to tag this run")

    def save():
        ai_out = {"version": 1, "model": "SpeciesNet (MegaDetector + species classifier)",
                  "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"), "photos": tags}
        with open(ai_path + ".tmp", "w") as f:
            json.dump(ai_out, f, separators=(",", ":"))
        os.replace(ai_path + ".tmp", ai_path)

    done = 0
    for i in range(0, len(todo), a.chunk):
        if (time.time() - t0) / 60 > a.minutes:
            print("Time budget reached; the rest waits for the next run.")
            break
        chunk = todo[i:i + a.chunk]
        with tempfile.TemporaryDirectory() as tmp:
            img = os.path.join(tmp, "img"); os.mkdir(img)
            name_to_id = {}
            for p in chunk:
                fn = f"{len(name_to_id):05d}.jpg"
                shutil.copy(os.path.join(a.data, p["thumb"]), os.path.join(img, fn))
                name_to_id[fn] = p["id"]
            out = os.path.join(tmp, "pred.json")
            cmd = [sys.executable, "-m", "speciesnet.scripts.run_model", "--folders", img,
                   "--predictions_json", out, "--country", a.country, "--admin1_region", a.region]
            r = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
            if r.returncode != 0 or not os.path.exists(out):
                print(r.stderr[-2000:], file=sys.stderr)
                sys.exit("SpeciesNet failed")
            for pred in json.load(open(out)).get("predictions", []):
                pid = name_to_id.get(os.path.basename(pred.get("filepath", "")))
                if pid:
                    tags[pid] = summarize(pred)
                    done += 1
        save()
        print(f"  tagged {done}/{len(todo)} ({(time.time() - t0) / 60:.1f} min)")
    save()
    c = Counter(v["s"] for v in tags.values())
    print(f"Tagged {done} this run. Totals: {dict(c.most_common())}")


if __name__ == "__main__":
    main()
