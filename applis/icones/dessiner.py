"""Fabrique l'icône dans tous les formats, à partir de embleme.svg (redessiné d'après logo-orga.png).
Demande Python avec Pillow, et Chrome ou Edge pour le rendu."""
import os, re, shutil, subprocess, sys, tempfile
from io import BytesIO
from PIL import Image, ImageDraw

ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.abspath(os.path.join(ICI, '..', '..'))
SVG = open(os.path.join(ICI, 'embleme.svg'), encoding='utf-8').read()
SANS_FOND = re.sub(r'<rect [^>]*url\(#fond\)"/>', '', SVG)
# En dessous de 48 pixels, seuls le « S » et l'œil restent lisibles.
SEUL = re.sub(r'<use [^>]*fantome[^>]*/>|<circle cx="256" cy="256"[^>]*/>', '', SVG).replace('viewBox="0 0 512 512"', 'viewBox="68 56 376 376"')

def navigateur():
    for r in (os.environ.get('ProgramFiles', ''), os.environ.get('ProgramFiles(x86)', '')):
        for c in ('Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'):
            if os.path.exists(os.path.join(r, c)): return os.path.join(r, c)
    return shutil.which('google-chrome') or shutil.which('chromium') or sys.exit('Chrome ou Edge introuvable')

def rendre(svg, n=1024):
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
        page = os.path.join(t, 'p.html'); sortie = os.path.join(t, 's.png')
        open(page, 'w', encoding='utf-8').write(f'<!doctype html><style>body{{margin:0;background:transparent}}svg{{display:block;width:{n}px;height:{n}px}}</style>{svg}')
        subprocess.run([navigateur(), '--headless=new', '--disable-gpu', '--no-first-run', f'--user-data-dir={t}/profil', '--hide-scrollbars', '--default-background-color=00000000', f'--window-size={n},{n}', f'--screenshot={sortie}', 'file:///' + page.replace('\\', '/')], check=True, capture_output=True, timeout=60)
        return Image.open(BytesIO(open(sortie, 'rb').read())).convert('RGBA').crop((0, 0, n, n))

ENTIER, MOTIF, PETIT = rendre(SVG), rendre(SANS_FOND), rendre(SEUL)

def icone(n, arrondi=.22):
    im = (PETIT if n < 48 else ENTIER).copy()
    if arrondi:
        m = Image.new('L', (4096, 4096), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, 4095, 4095], 4096 * arrondi, fill=255); im.putalpha(m.resize(im.size, Image.LANCZOS))
    return im.resize((n, n), Image.LANCZOS)

def sauver(im, *chemin):
    f = os.path.join(RACINE, *chemin); os.makedirs(os.path.dirname(f), exist_ok=True); im.save(f, optimize=True)

def marge(im, n, part, fond=None):
    """Motif réduit au centre : les systèmes rognent le bord en rond ou en goutte."""
    t = Image.new('RGBA', (n, n), (0, 0, 0, 0)) if fond is None else fond.resize((n, n), Image.LANCZOS); k = round(n * part)
    t.alpha_composite(im.resize((k, k), Image.LANCZOS), ((n - k) // 2, (n - k) // 2)); return t

FOND = rendre(re.sub(r'<circle cx="256" cy="256".*</svg>', '</svg>', SVG, flags=re.S))
W = ('panneau', 'public')
sauver(icone(180, 0).convert('RGB'), *W, 'icone-180.png')  # iPhone et iPad arrondissent eux-mêmes
for n in (192, 512): sauver(icone(n), *W, f'icone-{n}.png')
sauver(marge(MOTIF, 512, .74, FOND).convert('RGB'), *W, 'icone-pleine.png')
sauver(Image.open(os.path.join(ICI, 'logo-orga.png')).convert('RGB'), *W, 'logo-orga.png')
open(os.path.join(RACINE, *W, 'icone.svg'), 'w', encoding='utf-8', newline='\n').write(SEUL)
B = ('applis', 'bureau', 'icons')
for n, nom in ((32, '32x32.png'), (128, '128x128.png'), (256, '128x128@2x.png'), (512, 'icon.png')): sauver(icone(n), *B, nom)
T = (16, 24, 32, 48, 64, 128, 256); icone(256).save(os.path.join(RACINE, *B, 'icon.ico'), sizes=[(s, s) for s in T], append_images=[icone(s) for s in T])
sauver(marge(icone(824), 1024, 824 / 1024), *B, 'icon.icns')
for dpi, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
    A = ('applis', 'android', 'res', f'mipmap-{dpi}')
    sauver(marge(MOTIF, round(108 * k), .62), *A, 'icone_motif.png'); sauver(FOND.resize((round(108 * k),) * 2, Image.LANCZOS), *A, 'icone_fond.png'); sauver(icone(round(48 * k)), *A, 'icone.png')
print('icônes prêtes')
