"""Local font manifests and embedding. The original Google Fonts TTFs remain intact."""
from base64 import b64encode
from pathlib import Path
HERE=Path(__file__).parent
FONTS={
    'googlesans':('Google Sans','400 700'),
    'monasans':('Mona Sans','200 900'),
    'geist':('Geist','100 900'),
    'ibmplexsans':('IBM Plex Sans','100 700'),
    'inter':('Inter','100 900'),
    'manrope':('Manrope','200 800'),
    'bebasneue':('Bebas Neue','400'),
    'playfairdisplay':('Playfair Display','400 900'),
    'librebaskerville':('Libre Baskerville','400 700'),
    'dmsans':('DM Sans','100 1000'),
    'plusjakartasans':('Plus Jakarta Sans','200 800'),
    'pacifico':('Pacifico','400'),
    'bodonimoda':('Bodoni Moda','400 900'),
    'oswald':('Oswald','200 700'),
    'redhatdisplay':('Red Hat Display','300 900'),
    'mozillaheadline':('Mozilla Headline','200 700'),
}
def font_styles():
    assets=HERE/'fonts-assets'
    faces=[]
    for key,(family,weight) in FONTS.items():
        font=assets/(key+'.woff')
        fmt,mime=('woff','font/woff')
        if not font.is_file():
            font=assets/(key+'.ttf');fmt,mime=('truetype','font/ttf')
        data=b64encode(font.read_bytes()).decode('ascii')
        faces.append(f'@font-face{{font-family:"{family}";src:url(data:{mime};base64,{data}) format("{fmt}");font-weight:{weight};font-style:normal;font-display:swap}}')
    return (HERE/'fonts.css').read_text().replace('/* FONTS_FACES */','\n'.join(faces))
def font_notices():
    return '\n\nPaper Studio bundled fonts (SIL Open Font License 1.1)\n'+'\n\n'.join((HERE/'fonts-assets'/(key+'.OFL.txt')).read_text() for key in FONTS)
