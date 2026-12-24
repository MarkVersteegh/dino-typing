#!/usr/bin/env python3
"""Download bird photos (Wikimedia Commons, free licences only) for Vlugge Vogels.

Source per bird: an English Wikipedia article (its images in article order) or an explicit list of
Commons file names. Writes data/images/birds/<id>-<hash>.jpg and data/bird-photos.js
(window.BIRD_PHOTOS with attribution). Reruns reuse metadata and files already present, and remove
photos that are no longer selected.

Usage:
  python tools/download_bird_photos.py
  python tools/download_bird_photos.py --force   # re-download existing files
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import time
from html import unescape
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
PHOTO_DIR = ROOT / "data" / "images" / "birds"
OUTPUT_JS = ROOT / "data" / "bird-photos.js"
USER_AGENT = "Mozilla/5.0 (compatible; DinoTypenContentDownloader/1.0)"
TIMEOUT = 25
THUMB_WIDTH = 800
PHOTOS_PER_BIRD = 3
RATE_LIMIT = 1.0
MAX_RETRIES = 5

# (bird id in data/birds.js, English Wikipedia article or list of Commons file names).
# Explicit lists replace articles whose first images are skulls, specimens, drawings or the wrong subject.
BIRDS: list[tuple[str, str | list[str]]] = [
    ("dodo", ["Dodo_by_Julian_P._Hume.jpg", "Saftleven_dodo.jpg", "DodoMansur.jpg"]),
    ("kuiken", ["Day_old_chick_black_background.jpg", "Chicken_chick.jpg", "Baby_chick.jpg", "Chick.jpg"]),
    ("kiwi", ["TeTuatahianui.jpg", "Paora_2458.jpg"]),
    ("kip", ["Hen_chicken.jpg", "Rooster_portrait,_France.jpg",
             "Rooster_and_two_hens_among_grapevines_in_South_Tyrol_-_2026-09-24_-_DSC00226.jpg"]),
    ("pauw", ["Pavo_Real_Venezolano.jpg", "Peacock_Flying.jpg", "Peacock_on_tree_(52077240794).jpg"]),
    ("kalkoen", "Wild turkey"),
    ("koolmees", "Great tit"),
    ("roodborst", "European robin"),
    ("uil", "Western barn owl"),
    ("pinguin", ["Gentoo_Penguin_Swimming.jpg", "Gentoo_penguin_(Pygoscelis_papua)_on_nest.jpg", "Gentoo-Colony.jpg"]),
    ("toekan", "Toco toucan"),
    ("kolibrie", ["Ruby-throated_Hummingbird_(Archilochus_colubris)_RWD4.jpg",
                  "Archilochus_colubris_-flying_-male-8.jpg",
                  "Ruby-throated_hummingbird_(Archilochus_colubris)_female_Palopo.jpg"]),
    ("ijsvogel", "Common kingfisher"),
    ("papegaai", "Blue-and-yellow macaw"),
    ("ooievaar", "White stork"),
    ("flamingo", "Greater flamingo"),
    ("struisvogel", "Common ostrich"),
    ("zwaan", "Mute swan"),
    ("papegaaiduiker", "Atlantic puffin"),
    ("eend", "Mallard"),
    ("duif", "Homing pigeon"),
    ("albatros", "Wandering albatross"),
    ("grutto", "Bar-tailed godwit"),
    ("gierzwaluw", "Common swift"),
    ("steenarend", "Golden eagle"),
    ("slechtvalk", "Peregrine falcon"),
]

SKIP_WORDS = ("map", "range", "distribution", "skull", "egg", "diagram", "logo", "stamp", "coat_of_arms",
              "sound", "spectrogram", "mhnt", "mwnh", "naturalis", "museum", "audubon")

FREE_LICENSE = re.compile(r"^(CC BY|CC0|Public domain|PD)", re.IGNORECASE)


def fetch(url: str) -> bytes:
    for attempt in range(MAX_RETRIES + 1):
        try:
            with urlopen(Request(url, headers={"User-Agent": USER_AGENT}), timeout=TIMEOUT) as resp:
                return resp.read()
        except HTTPError as err:
            if err.code != 429 or attempt == MAX_RETRIES:
                raise
            wait = int(err.headers.get("Retry-After") or 0) or 5 * 2 ** attempt
            print(f"  rate limited, waiting {wait}s", flush=True)
            time.sleep(wait)
    raise AssertionError("unreachable")


def api(base: str, params: dict) -> dict:
    return json.loads(fetch(f"{base}?{urlencode({**params, 'format': 'json'})}"))


def candidate_images(source: str | list[str]) -> list[str]:
    if isinstance(source, list):
        return source
    data = api("https://en.wikipedia.org/w/api.php", {"action": "parse", "page": source, "prop": "images", "redirects": 1})
    return [name for name in data["parse"]["images"] if is_article_candidate(name)]


def is_article_candidate(name: str) -> bool:
    lower = name.lower()
    return lower.endswith((".jpg", ".jpeg")) and not any(w in lower for w in SKIP_WORDS)


def load_previous() -> dict[str, dict]:
    if not OUTPUT_JS.exists():
        return {}
    text = OUTPUT_JS.read_text(encoding="utf-8")
    data = json.loads(text[text.index("{"):text.rindex("}") + 1])
    return {photo["file"]: photo for photos in data.values() for photo in photos}


def file_info(name: str) -> dict | None:
    data = api("https://commons.wikimedia.org/w/api.php", {
        "action": "query", "titles": f"File:{name}", "prop": "imageinfo",
        "iiprop": "url|extmetadata", "iiurlwidth": THUMB_WIDTH,
    })
    page = next(iter(data["query"]["pages"].values()))
    if "imageinfo" not in page:
        return None
    info = page["imageinfo"][0]
    meta = info.get("extmetadata", {})
    license_name = meta.get("LicenseShortName", {}).get("value", "")
    if not FREE_LICENSE.match(license_name):
        return None
    artist = re.sub(r"<[^>]+>", "", unescape(meta.get("Artist", {}).get("value", ""))).strip() or "onbekend"
    return {
        "thumb": info["thumburl"],
        "source": info["descriptionurl"],
        "author": re.sub(r"\s+", " ", artist)[:120],
        "license": license_name,
        "file": name,
    }


def write_output(result: dict[str, list[dict]]) -> None:
    OUTPUT_JS.write_text(
        "// Generated by tools/download_bird_photos.py. Do not edit by hand.\n"
        f"window.BIRD_PHOTOS = {json.dumps(result, ensure_ascii=False, indent=4)};\n",
        encoding="utf-8",
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="re-download existing files")
    args = parser.parse_args()

    PHOTO_DIR.mkdir(parents=True, exist_ok=True)
    previous = load_previous()
    result: dict[str, list[dict]] = {}

    for bird_id, source in BIRDS:
        photos = []
        for name in candidate_images(source):
            if len(photos) == PHOTOS_PER_BIRD:
                break
            target = PHOTO_DIR / f"{bird_id}-{hashlib.sha1(name.encode()).hexdigest()[:8]}.jpg"
            src = target.relative_to(ROOT).as_posix()
            known = previous.get(name)
            if known and target.exists() and not args.force:
                photos.append({**known, "src": src})
                continue
            info = file_info(name)
            time.sleep(RATE_LIMIT)
            if not info:
                continue
            target.write_bytes(fetch(info.pop("thumb")))
            time.sleep(RATE_LIMIT)
            photos.append({"src": src, **info})
        print(f"{bird_id}: {len(photos)} photos", flush=True)
        result[bird_id] = photos
        write_output(result)

    selected = {Path(p["src"]).name for photos in result.values() for p in photos}
    for stale in PHOTO_DIR.glob("*.jpg"):
        if stale.name not in selected:
            stale.unlink()
    return 0


if __name__ == "__main__":
    sys.exit(main())
