"""Prepares Archivo (SIL Open Font License) for the page.
   python3 plan/face.py <folder with the files of @fontsource-variable/archivo>
Writes src/data/archivo.woff2 (the page font), src/data/archivo-ext.woff2 (the ʻokina and the macron letters) and src/data/letters.json (outlines of the letters that stand in the scene)."""
import json, os, sys
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib import instancer
from fontTools.pens.recordingPen import DecomposingRecordingPen

here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, "..", "src", "data")
LATIN = os.path.join(sys.argv[1], "archivo-latin-wdth-normal.woff2")
for name, target, chars in [(LATIN, "archivo.woff2", None),
                            (LATIN.replace("latin-", "latin-ext-"), "archivo-ext.woff2", "āĀēĒīĪōŌūŪ")]:
    page = instancer.instantiateVariableFont(TTFont(name), {"wght": (450, 830), "wdth": (100, 125)})
    if not chars:
        # Archivo has no ʻokina. The opening single quote is the same shape.
        for table in page["cmap"].tables:
            if table.isUnicode():
                table.cmap[0x2BB] = page.getBestCmap()[0x2018]
    if chars:
        cut = subset.Subsetter()
        cut.populate(text=chars)
        cut.subset(page)
    page.flavor = "woff2"
    page.save(os.path.join(out, target))
    print(target, "missing:", [c for c in chars or "" if ord(c) not in page.getBestCmap()])

solid = instancer.instantiateVariableFont(TTFont(LATIN), {"wght": 760, "wdth": 112})
glyphs, names, letters = solid.getGlyphSet(), solid.getBestCmap(), {}
CHARS = " &,.’ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
for ch in CHARS:
    pen = DecomposingRecordingPen(glyphs)
    glyphs[names[ord(ch)]].draw(pen)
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
    letters[ch] = {"ha": glyphs[names[ord(ch)]].width,
                   "o": " ".join(p if isinstance(p, str) else str(round(p)) for p in path)}
json.dump({"glyphs": letters, "resolution": solid["head"].unitsPerEm, "familyName": "Archivo",
           "boundingBox": {"yMin": -200, "yMax": 900, "xMin": 0, "xMax": 1000},
           "underlinePosition": 0, "underlineThickness": 0},
          open(os.path.join(out, "letters.json"), "w"), ensure_ascii=False)
