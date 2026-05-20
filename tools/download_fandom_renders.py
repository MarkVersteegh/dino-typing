#!/usr/bin/env python3
"""One-time download of JWA hybrid renders from Fandom wikis."""

import json
import re
import sys
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, quote
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
FANDOM_DIR = ROOT / "data" / "images" / "fandom"
USER_AGENT = "Mozilla/5.0 (compatible; MousePracticeContentDownloader/1.0)"
TIMEOUT = 25
MIN_WIDTH = 300

WIKI = "https://jurassicpark.fandom.com"

HYBRIDS = [
    ("acrocanthops", "Acrocanthops"),
    ("alankylosaurus", "Alankylosaurus"),
    ("alloraptor", "Alloraptor"),
    ("allosinosaurus", "Allosinosaurus"),
    ("ankylodactylus", "Ankylodactylus"),
    ("ankylomoloch", "Ankylomoloch"),
    ("ankyntrosaurus", "Ankyntrosaurus"),
    ("aquicomilus", "Aquicomilus"),
    ("aquisaurus", "Aquisaurus"),
    ("arctalces", "Arctalces"),
    ("ardontosaurus", "Ardontosaurus"),
    ("armbrusters_wolf", "Armbruster's Wolf"),
    ("bajatonodon", "Bajatonodon"),
    ("becklolyth", "Becklolyth"),
    ("becklophosaurus", "Becklophosaurus"),
    ("carbotoceratops", "Carbotoceratops"),
    ("carnotarkus", "Carnotarkus"),
    ("centroceratops", "Centroceratops"),
    ("coelhaast", "Coelhaast"),
    ("concakuisaurus", "Concakuisaurus"),
    ("dakotanops", "Dakotanops"),
    ("darwezopteryx", "Darwezopteryx"),
    ("dilophoboa", "Dilophoboa"),
    ("diloranosaurus", "Diloranosaurus"),
    ("diplovenator", "Diplovenator"),
    ("dodocevia", "Dodocevia"),
    ("dracoceratops", "Dracoceratops"),
    ("dreadactylus", "Dreadactylus"),
    ("dsungaia", "Dsungaia"),
    ("edaphocevia", "Edaphocevia"),
    ("enteloceros", "Enteloceros"),
    ("entelomoth", "Entelomoth"),
    ("eremoceros", "Eremoceros"),
    ("fukuimimus", "Fukuimimus"),
    ("gigaspikasaur", "Gigaspikasaur"),
    ("glyptoceras", "Glyptoceras"),
    ("grylenken", "Grylenken"),
    ("indominus_rex", "Indominus Rex"),
    ("indoraptor_gen_2", "Indoraptor Gen 2"),
    ("keratoporcus", "Keratoporcus"),
    ("koolabourgiana", "Koolabourgiana"),
    ("lystrosuchus", "Lystrosuchus"),
    ("mammotherium", "Mammotherium"),
    ("megalosuchus", "Megalosuchus"),
    ("megamimus", "Megamimus"),
    ("megistocurus", "Megistocurus"),
    ("monkeydactyl", "Monkeydactyl"),
    ("monolometrodon", "Monolometrodon"),
    ("monomimus", "Monomimus"),
    ("monostegotops", "Monostegotops"),
    ("nanophosaurus", "Nanophosaurus"),
    ("nodopatotitan", "Nodopatotitan"),
    ("ovilophomoloch", "Ovilophomoloch"),
    ("panthera_blytheae", "Panthera Blytheae"),
    ("paramoloch", "Paramoloch"),
    ("parasaurolophus_lux", "Parasaurolophus Lux"),
    ("phorusaura", "Phorusaura"),
    ("poukaidei", "Poukaidei"),
    ("pteraquetzal", "Pteraquetzal"),
    ("pyrosuchus", "Pyrosuchus"),
    ("pyrritator", "Pyrritator"),
    ("rajakylosaurus", "Rajakylosaurus"),
    ("rajatholus", "Rajatholus"),
    ("rinchicyon", "Rinchicyon"),
    ("sarcosaurus", "Sarcosaurus"),
    ("scorpius_rex", "Scorpios Rex"),
    ("scutophicyon", "Scutophicyon"),
    ("segnoraptor", "Segnoraptor"),
    ("shantunrax", "Shantunrax"),
    ("sinokotaraptor", "Sinokotaraptor"),
    ("skoolasaurus", "Skoolasaurus"),
    ("skorpiodactylus", "Skorpiodactylus"),
    ("smilocephalosaurus", "Smilocephalosaurus"),
    ("spinoceratops", "Spinoceratops"),
    ("spinonyx", "Spinonyx"),
    ("spinotasuchus", "Spinotasuchus"),
    ("stegodeus", "Stegodeus"),
    ("tarbognathus", "Tarbognathus"),
    ("thylaconyx", "Thylaconyx"),
    ("titanotor", "Titanotor"),
    ("tragodistis", "Tragodistis"),
    ("tryostronix", "Tryostronix"),
    ("tsintamoth", "Tsintamoth"),
    ("tyrannolophosaur", "Tyrannolophosaur"),
    ("utasinoraptor", "Utasinoraptor"),
]

# Words that indicate icon/UI images, not creature renders
SKIP_PATTERNS = re.compile(
    r"icon|profile|badge|class\b|resist|immunity|swap|shield|strike|impact|rampage"
    r"|charge|counter|heal|wound|cloak|taunt|vulnerability|cleanse|ferocious"
    r"|defense|decelerating|stun|distraction|swoop|dig\b|escape|crush|current",
    re.IGNORECASE,
)


def api_query(params: dict) -> dict:
    url = f"{WIKI}/api.php?{urlencode(params)}"
    req = Request(url, headers={"User-Agent": USER_AGENT})
    with urlopen(req, timeout=TIMEOUT) as resp:
        return json.loads(resp.read())


def get_page_images(page_title: str) -> list[str]:
    """Get all image filenames on a wiki page."""
    data = api_query({
        "action": "query",
        "titles": page_title,
        "prop": "images",
        "imlimit": "50",
        "format": "json",
    })
    for page in data.get("query", {}).get("pages", {}).values():
        return [img["title"] for img in page.get("images", [])]
    return []


def get_image_info(file_titles: list[str]) -> dict[str, dict]:
    """Batch query image info. Returns {title: {url, width, height}}."""
    result = {}
    for i in range(0, len(file_titles), 50):
        batch = file_titles[i:i + 50]
        data = api_query({
            "action": "query",
            "titles": "|".join(batch),
            "prop": "imageinfo",
            "iiprop": "url|size",
            "format": "json",
        })
        for page in data.get("query", {}).get("pages", {}).values():
            if "missing" in page:
                continue
            info = page.get("imageinfo", [{}])[0]
            if info.get("url"):
                result[page["title"]] = {
                    "url": info["url"],
                    "width": info.get("width", 0),
                    "height": info.get("height", 0),
                }
    return result


def score_image(file_title: str, name: str, width: int) -> int:
    """Higher = better render candidate."""
    lower = file_title.lower()
    bare = lower.removeprefix("file:")

    # Skip ability icons and UI elements
    if SKIP_PATTERNS.search(bare):
        return -1

    # Skip images that are clearly the card (exact match {Name}.png)
    if bare == f"{name.lower()}.png":
        return -1

    # Too small
    if width < MIN_WIDTH:
        return -1

    # Scoring
    s = width  # larger = better
    if "render" in lower:
        s += 10000
    if "presskit" in lower:
        s += 5000
    if name.lower().replace(" ", "") in bare.replace(" ", "").replace("_", ""):
        s += 1000

    return s


def download(url: str, target: Path) -> bool:
    req = Request(url, headers={"User-Agent": USER_AGENT})
    with urlopen(req, timeout=TIMEOUT) as resp:
        target.write_bytes(resp.read())
    return True


def main() -> int:
    FANDOM_DIR.mkdir(parents=True, exist_ok=True)
    downloaded = 0
    not_found = []

    for did, name in HYBRIDS:
        target = FANDOM_DIR / f"{did}.png"
        if target.exists():
            print(f"  Exists: {did}")
            downloaded += 1
            continue

        # Try {Name}/JW:_A subpage first, then main page
        page_titles = [
            f"{name}/JW: A",
            name,
        ]

        best_url = None
        best_score = -1

        for page_title in page_titles:
            try:
                images = get_page_images(page_title)
            except (HTTPError, URLError, TimeoutError, OSError):
                continue

            if not images:
                continue

            # Filter out obvious non-renders before querying info
            candidates = [t for t in images if not SKIP_PATTERNS.search(t.removeprefix("File:"))]
            if not candidates:
                continue

            try:
                info = get_image_info(candidates)
            except (HTTPError, URLError, TimeoutError, OSError):
                continue

            for title, data in info.items():
                s = score_image(title, name, data["width"])
                if s > best_score:
                    best_score = s
                    best_url = data["url"]

            if best_score >= 10000:
                break  # found a render, no need to check other pages

        if best_url:
            try:
                download(best_url, target)
                print(f"  Downloaded: {did} (score {best_score})")
                downloaded += 1
            except (HTTPError, URLError, TimeoutError, OSError) as exc:
                print(f"  Failed: {did}: {exc}")
                not_found.append(did)
        else:
            print(f"  Not found: {did}")
            not_found.append(did)

    print(f"\nDone: {downloaded} downloaded, {len(not_found)} not found")
    if not_found:
        print("Not found:", ", ".join(not_found))
    return 0


if __name__ == "__main__":
    sys.exit(main())
