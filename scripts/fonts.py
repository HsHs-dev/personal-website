"""The site's typefaces, each in two parts: src/fonts/<name>.css, and the first part's file beside it.

A typeface has hundreds of letters that an English page never shows. So the letters of English, the figures and the
common marks are cut into a file of their own, which is all that most pages load. Any other letter (é, ø) comes from the
whole file, which a browser fetches only for a page that has one. Nothing can be missing, whatever is written.

  pip install fonttools brotli
  python3 scripts/fonts.py

To add a typeface: npm install its @fontsource package, add a line to SHEETS, run this, and import src/fonts/<name>.css.
"""
import pathlib, re
from fontTools import subset

root = pathlib.Path(__file__).resolve().parent.parent
out = root / 'src/fonts'
# name: the package's own stylesheet
SHEETS = {
    'bricolage-grotesque': '@fontsource-variable/bricolage-grotesque/index.css',
    'caveat': '@fontsource-variable/caveat/index.css',
    'fraunces': '@fontsource-variable/fraunces/index.css',
    'fraunces-soft': '@fontsource-variable/fraunces/soft.css',
    'fraunces-soft-italic': '@fontsource-variable/fraunces/soft-italic.css',
    'inter-opsz': '@fontsource-variable/inter/opsz.css',
    'newsreader': '@fontsource-variable/newsreader/index.css',
    'barlow-condensed-600': '@fontsource/barlow-condensed/600.css',
    'cormorant-garamond-500-italic': '@fontsource/cormorant-garamond/500-italic.css',
    'cormorant-garamond-600': '@fontsource/cormorant-garamond/600.css',
    'cormorant-garamond-600-italic': '@fontsource/cormorant-garamond/600-italic.css',
    'lilita-one-400': '@fontsource/lilita-one/400.css',
    'sriracha-400': '@fontsource/sriracha/400.css',
    'unifrakturmaguntia-400': '@fontsource/unifrakturmaguntia/400.css',
    'aref-ruqaa-400': '@fontsource/aref-ruqaa/arabic-400.css',
    'aref-ruqaa-700': '@fontsource/aref-ruqaa/arabic-700.css',
}
# English: ASCII, and the marks that stand in well-set text (no-break space, ©, °, ·, ×, dashes, quotes, bullet, ellipsis).
COMMON = {*range(0x20, 0x7F), 0xA0, 0xA9, 0xB0, 0xB7, 0xD7, 0x2010, 0x2011, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026}
LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'

# (A line's end and a tab have no drawing: they belong to the first part, or they would fetch the second.)
BLANK = {0x09, 0x0A, 0x0D}

def cut(source, letters, name):
    options = subset.Options(flavor='woff2', layout_features=['*'], hinting=False, notdef_outline=True)
    font = subset.load_font(str(source), options)
    maker = subset.Subsetter(options)
    maker.populate(unicodes=letters)
    maker.subset(font)
    subset.save_font(font, str(out / (name + '.woff2')), options)

def points(spec):
    for part in spec.replace('U+', '').split(','):
        first, _, last = part.strip().partition('-')
        yield from range(int(first, 16), int(last or first, 16) + 1)

def spec(letters):
    runs = []
    for point in sorted(letters):
        if runs and runs[-1][1] == point - 1: runs[-1][1] = point
        else: runs.append([point, point])
    return ','.join(f'U+{a:04X}' + (f'-{b:04X}' if b > a else '') for a, b in runs)

FIRST = '/* Made by scripts/fonts.py from %s: do not change it here. */\n'
face = lambda rules, url, letters='': '@font-face {\n' + rules + f'  src: url({url}) format(\'woff2\');\n' + (f'  unicode-range: {letters};\n' if letters else '') + '}\n'
for old in out.glob('*'): old.unlink()
for name, sheet in SHEETS.items():
    folder, css = pathlib.PurePosixPath(sheet).parent, FIRST % sheet
    for body in re.findall(r'@font-face \{\n(.*?)\n\}', (root / 'node_modules' / sheet).read_text(), re.S):
        rules = ''.join(line + '\n' for line in body.split('\n') if not re.match(r'\s*(src|unicode-range):', line))
        file = re.search(r'url\(\./(files/[^)]+\.woff2)\)', body)[1]
        letters = (re.search(r'unicode-range: ([^;]+);', body) or [None, ''])[1]
        if 'U+0000-00FF' in letters:
            cut(root / 'node_modules' / folder / file, COMMON, name)
            css += face(rules, f'./{name}.woff2', spec(COMMON | BLANK)) + face(rules, f'{folder}/{file}', spec(set(points(letters)) - COMMON - BLANK))
        else: css += face(rules, f'{folder}/{file}', letters)
    (out / (name + '.css')).write_text(css)

# The hall's clock is painted in Aref Ruqaa, and has twelve numerals and one word: a typeface of its own, for them alone.
css = FIRST % '@fontsource/aref-ruqaa'
for weight, letters in ((700, '٠١٢٣٤٥٦٧٨٩'), (400, 'الرياض')):
    cut(root / f'node_modules/@fontsource/aref-ruqaa/files/aref-ruqaa-arabic-{weight}-normal.woff2', {ord(letter) for letter in letters + ' '}, f'clock-{weight}')
    css += face(f"  font-family: 'Hall Clock';\n  font-style: normal;\n  font-display: swap;\n  font-weight: {weight};\n", f'./clock-{weight}.woff2')
(out / 'clock.css').write_text(css)

# The lettering inside the doors, from a file kept with them.
doors = 'src/components/doors/assets/instrument-sans-latin.woff2'
cut(root / doors, COMMON, 'door-body')
rules = "  font-family: HDSBody;\n  font-style: normal;\n  font-weight: 400 600;\n  font-display: swap;\n"
(out / 'door-body.css').write_text(FIRST % doors + face(rules, './door-body.woff2', spec(COMMON | BLANK)) + face(rules, '../components/doors/assets/instrument-sans-latin.woff2', spec(set(points(LATIN)) - COMMON - BLANK)))
