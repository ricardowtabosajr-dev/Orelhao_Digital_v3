import sys, fitz
src, out = sys.argv[1], sys.argv[2]
d = fitz.open(src)
for i, pg in enumerate(d):
    pix = pg.get_pixmap(matrix=fitz.Matrix(2.5, 2.5))
    pix.save(f"{out}/ploomes-{i + 1}.png")
    print(i + 1, pix.width, pix.height)
