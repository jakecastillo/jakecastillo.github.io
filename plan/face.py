"""Prepares Mona Sans (SIL Open Font License) for the page.
   uv run --with fonttools,brotli,skia-pathops python plan/face.py <folder with MonaSans[wdth,wght].ttf, from github.com/google/fonts/tree/main/ofl/monasans>
Then run "npm run format", so that the outlines stay readable.
Writes src/data/text.woff2 (the page font), src/data/sign.woff2 (headings on the plain page) and src/data/letters.json (outlines of the letters that stand in the scene).
The licence reserves the name "Mona" for the original files, so these changed ones are called Blocks Sans."""
import json, os, sys
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib import instancer
from fontTools.ttLib.removeOverlaps import removeOverlaps
from fontTools.pens.recordingPen import DecomposingRecordingPen

here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, "..", "src", "data")
SOURCE = os.path.join(sys.argv[1], "MonaSans[wdth,wght].ttf")
NAME = "Blocks Sans"
HEAVY = {"wght": 850, "wdth": 112}
# A capital I with serifs, so that "AI" is not read as "Al", and the two-storey a.
FORMS = {"I": "I.ss02", "a": "a.ss05"}
CHARS = " &,.’ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
MARKS = "āĀēĒīĪōŌūŪʻ‘’"
TEXT = "".join(map(chr, range(0x20, 0x7F))) + "\u00a0©«°·»×é–—“”•…→" + MARKS


def cut(limits, chars, target):
    font = instancer.instantiateVariableFont(TTFont(SOURCE), limits)
    if "gvar" in font:
        for g in font.getGlyphOrder():
            font["gvar"].variations.setdefault(g, [])
    names = font.getBestCmap()
    for table in font["cmap"].tables:
        if table.isUnicode():
            # There is no ʻokina. The opening single quote is the same shape.
            table.cmap[0x2BB] = names[0x2018]
            for ch, glyph in FORMS.items():
                table.cmap[ord(ch)] = glyph
    options = subset.Options()
    options.layout_features = ["kern", "mark", "mkmk", "ccmp", "locl"]
    options.hinting = False
    keep = subset.Subsetter(options)
    keep.populate(text=chars)
    keep.subset(font)
    for record in font["name"].names:
        if record.nameID in (1, 3, 4, 16):
            record.string = NAME
        if record.nameID == 6:
            record.string = NAME.replace(" ", "")
    font.flavor = "woff2"
    font.save(os.path.join(out, target))
    print(target, "missing:", [c for c in chars if ord(c) not in font.getBestCmap()])


cut({"wght": (440, 750), "wdth": 98}, TEXT, "text.woff2")
cut(HEAVY, CHARS + MARKS + "-?!0123456789", "sign.woff2")

solid = instancer.instantiateVariableFont(TTFont(SOURCE), HEAVY)
names, letters = solid.getBestCmap(), {}
# The strokes of a variable font cross each other. Solid letters need one clean outline.
removeOverlaps(solid, [FORMS.get(ch, names[ord(ch)]) for ch in CHARS])
glyphs = solid.getGlyphSet()
for ch in CHARS:
    glyph = FORMS.get(ch, names[ord(ch)])
    pen = DecomposingRecordingPen(glyphs)
    glyphs[glyph].draw(pen)
    path = []
    for op, a in pen.value:
        if op == "moveTo":
            path += ["m", *a[0]]
        elif op == "lineTo":
            path += ["l", *a[0]]
        elif op == "qCurveTo":
            for i in range(len(a) - 1):
                c, n = a[i], a[i + 1]
                e = n if i == len(a) - 2 else ((c[0] + n[0]) / 2, (c[1] + n[1]) / 2)
                path += ["q", *e, *c]
        elif op == "curveTo":
            path += ["b", *a[2], *a[0], *a[1]]
    letters[ch] = {"ha": glyphs[glyph].width,
                   "o": " ".join(p if isinstance(p, str) else str(round(p)) for p in path)}
json.dump({"glyphs": letters, "resolution": solid["head"].unitsPerEm, "familyName": NAME,
           "boundingBox": {"yMin": -200, "yMax": 900, "xMin": 0, "xMax": 1000},
           "underlinePosition": 0, "underlineThickness": 0},
          open(os.path.join(out, "letters.json"), "w"), ensure_ascii=False)
