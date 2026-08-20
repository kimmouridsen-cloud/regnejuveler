# 💎 Regnejuveler

Et regnespil for børn, der elsker matematik **og** ædelsten.

Løs plus-stykker, tjen point, og brug dem i butikken på 24 forskellige ædelsten
— fra almindelig kvarts til legendarisk rød beryl — som samles i din egen virtuelle samling.

## Sådan spilles

- På spillebanen svæver 6 bobler rundt. Hver boble viser kun sin **præmie** — ikke regnestykket!
- Tryk på en boble for at afsløre stykket. Fra det øjeblik falder præmien med **1 point hvert 3. sekund**, så regn koncentreret.
- Forkert svar koster 2 point ekstra — men du må prøve igen.
- Trykker du "Tilbage", popper boblen uden gevinst (så man ikke kan smugkigge og regne i fred).
- Jo sværere stykke (flere cifre, flere tal, flere menter), jo større præmie: fra ~10 point op til ~100.
- De sværeste bobler gemmer på stykker med **tre tal** (fx 236 + 485 + 193).

## Teknik

- Ren statisk side: HTML + ES-moduler + [Phaser 3](https://phaser.io) fra CDN. Ingen build-step.
- Ædelstenene er procedurelt genererede SVG'er (facetter, gradienter, glimt) — ingen billedfiler.
- Fremskridt gemmes i `localStorage` på enheden.
- Al UI-tekst er på dansk.

## Kør lokalt

ES-moduler kræver en webserver (ikke `file://`):

```bash
python3 -m http.server 8724
```

Åbn derefter <http://localhost:8724>.

## Deployment

Se [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) — sitet deployes som statiske filer på Netlify.

## Struktur

```
index.html          – viewport/CSS + overlays til butik & samling
js/main.js          – Phaser-opsætning og scener
js/problems.js      – sværhedsgrader, generering af stykker, præmier
js/gems.js          – kataloget over 24 ædelsten
js/gemRenderer.js   – procedural SVG-rendering af stenene
js/storage.js       – gemt tilstand (localStorage, versioneret)
js/audio.js         – lydeffekter: rigtige klip (sounds/) + synth-fallback
js/scenes/          – Menu, Play (svævende bobler), Focus (svar-skærm)
js/ui/              – butik og samling som DOM-overlays
```

## Lyd

Lydeffekter fra [Kenney.nl](https://kenney.nl) (Interface Sounds, Digital Audio, Music Jingles) – CC0-licens. Hvis lydfilerne ikke kan hentes, falder spillet tilbage på syntetiserede lyde.
