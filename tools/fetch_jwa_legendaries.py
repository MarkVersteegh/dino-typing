#!/usr/bin/env python3
"""
Fetch JWA legendary hybrid stats from paleo.gg and print dinos.js entries.
Run once, then paste the printed JS blocks into data/dinos.js.

Usage:
  python tools/fetch_jwa_legendaries.py
  python tools/fetch_jwa_legendaries.py --slug indominus_rex   # single dino for testing
"""

from __future__ import annotations

import argparse
import re
import sys
import time
from html import unescape
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
JWA_DINODEX = "https://www.paleo.gg/games/jurassic-world-alive/dinodex"
USER_AGENT = "Mozilla/5.0 (compatible; MousePracticeContentDownloader/1.0)"
REQUEST_TIMEOUT = 25
RATE_LIMIT = 0.25

# (paleo.gg slug, display name) — 85 legendary hybrids not yet in the game
HYBRID_LEGENDARIES: list[tuple[str, str]] = [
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


def fetch_text(url: str) -> str:
    req = Request(url, headers={"User-Agent": USER_AGENT})
    with urlopen(req, timeout=REQUEST_TIMEOUT) as resp:
        body = resp.read()
        ct = resp.headers.get("Content-Type", "")
        enc_match = re.search(r"charset=([^;\s]+)", ct, re.IGNORECASE)
        encoding = enc_match.group(1) if enc_match else "utf-8"
        return body.decode(encoding, errors="replace")


def html_to_text(html: str) -> str:
    """Strip tags; collapse whitespace."""
    html = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", html, flags=re.DOTALL | re.IGNORECASE)
    html = re.sub(r"<[^>]+>", " ", html)
    return re.sub(r"\s+", " ", html).strip()


def parse_basic_stats(text: str) -> dict[str, str]:
    """Extract HP, damage, speed, armor, crit from 'Basic Stats N N N N% N%' pattern."""
    m = re.search(
        r"Basic Stats\s+([\d,]+)\s+([\d,]+)\s+(\d+)\s+([\d.]+%)\s+([\d.]+%)",
        text,
    )
    if not m:
        return {}
    return {
        "hp": m.group(1),
        "damage": m.group(2),
        "speed": m.group(3),
        "armor": m.group(4),
        "crit": m.group(5),
    }


def find_class(text: str, name: str) -> str:
    """Extract JWA class — appears right after the creature name in the text."""
    class_words = r"(?:Cunning|Fierce|Resilient|Wildcard)"
    m = re.search(
        rf"{re.escape(name)}\s+({class_words}(?:\s+{class_words})*)",
        text,
        re.IGNORECASE,
    )
    return m.group(1).strip() if m else ""


def find_description(text: str) -> str:
    """Extract description text — appears after 'Description' label, before ability keywords."""
    m = re.search(r"\bDescription\s+", text)
    if not m:
        return ""
    rest = text[m.end():]
    for boundary in ("Expertise", "DNA Source", "Has Special", "About ", "Rarity Class"):
        idx = rest.find(boundary)
        if idx != -1:
            rest = rest[:idx]
    return unescape(rest.strip()[:400])


def js_string(s: str) -> str:
    """Escape a string for use inside single quotes in JS."""
    return s.replace("\\", "\\\\").replace("'", "\\'")


def build_entry(slug: str, name: str, order: int, html: str) -> str:
    text = html_to_text(html)
    stats = parse_basic_stats(text)

    hp     = stats.get("hp", "")
    damage = stats.get("damage", "")
    speed  = stats.get("speed", "")
    armor  = stats.get("armor", "")
    crit   = stats.get("crit", "")
    cls    = find_class(text, name)
    desc   = find_description(text)

    stats_lines: list[str] = []
    if cls:
        stats_lines.append(f"                {{ label: 'Class', value: '{js_string(cls)}' }},")
    if hp:
        stats_lines.append(f"                {{ label: 'HP', value: '{js_string(hp)}' }},")
    if damage:
        stats_lines.append(f"                {{ label: 'Damage', value: '{js_string(damage)}' }},")
    if speed:
        stats_lines.append(f"                {{ label: 'Speed', value: '{js_string(speed)}' }},")
    if armor:
        stats_lines.append(f"                {{ label: 'Armor', value: '{js_string(armor)}' }},")
    if crit:
        stats_lines.append(f"                {{ label: 'Critical', value: '{js_string(crit)}' }},")

    stats_block = "\n".join(stats_lines) if stats_lines else "                // stats unavailable"
    desc_js = js_string(desc) if desc else f"Hybrid creature from Jurassic World Alive."
    discovery_js = "Hybrid creature created in Jurassic World Alive (Ludia/Jam City). Components: see paleoDinoDbUrl."

    return f"""        {{
            id: '{slug}',
            name: '{js_string(name)}',
            rarity: 'legendary',
            unlockOrder: {order},
            stats: [
{stats_block}
            ],
            sections: {{
                description: '{desc_js}',
                discovery: '{discovery_js}'
            }},
            images: {{ card: jwaCard('{slug}'), heroCandidates: heroCandidates('{slug}') }},
            external: jwaExternal('{slug}')
        }},"""


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--slug", help="Fetch a single slug for testing")
    args = parser.parse_args()

    target = [(s, n) for s, n in HYBRID_LEGENDARIES if args.slug is None or s == args.slug]
    if args.slug and not target:
        print(f"Unknown slug: {args.slug}", file=sys.stderr)
        return 1

    start_order = 87
    entries: list[str] = []

    for i, (slug, name) in enumerate(target):
        url = f"{JWA_DINODEX}/{slug}"
        print(f"Fetching {name} ({slug}) ...", file=sys.stderr)
        try:
            html = fetch_text(url)
            order = start_order + HYBRID_LEGENDARIES.index((slug, name))
            entry = build_entry(slug, name, order, html)
            entries.append(entry)
        except (HTTPError, URLError, TimeoutError, OSError) as exc:
            print(f"  ! Failed: {exc}", file=sys.stderr)
            order = start_order + HYBRID_LEGENDARIES.index((slug, name))
            entries.append(f"        // FETCH FAILED: {slug} ({name}) unlockOrder {order}")
        if i < len(target) - 1:
            time.sleep(RATE_LIMIT)

    print("\n".join(entries))
    return 0


if __name__ == "__main__":
    sys.exit(main())
