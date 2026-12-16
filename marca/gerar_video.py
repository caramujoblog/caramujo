# Vídeo curto (Reels 1080x1920, 28 s) mostrando como criar um blog no Caramujo, em letra de máquina de escrever.
# Uso: python3 marca/gerar_video.py  (a partir da pasta do projeto; precisa do ffmpeg). Saída: marca/instagram/03-video.mp4
import os
import shutil
import subprocess
import sys
import tempfile

sys.argv = [sys.argv[0]]
from PIL import Image, ImageDraw  # noqa: E402



W, H, FPS = 1080, 1920, 30
M = 110
PAPEL, TINTA, CINZA_C, FITA_C = (251, 251, 249), (27, 26, 24), (110, 108, 102), (179, 38, 30)
CAIXA = (240, 239, 233)
_cache = {}


def fonte(peso, tam):
    import io
    from fontTools.ttLib import TTFont
    from PIL import ImageFont
    if (peso, tam) not in _cache:
        f = TTFont(f"public/fontes/courier-prime-{peso}.woff2")
        f.flavor = None
        b = io.BytesIO()
        f.save(b)
        b.seek(0)
        _cache[(peso, tam)] = ImageFont.truetype(b, tam)
    return _cache[(peso, tam)]


def digitado(texto, f, ini, dur):
    """Parte do texto que já apareceu no quadro f, digitando de ini a ini+dur."""
    if f < ini:
        return ""
    return texto[: int(len(texto) * min(1, (f - ini) / max(1, dur)))]


def cursor(f):
    return "_" if (f // 12) % 2 == 0 else " "


def quebrar(d, texto, f, largura):
    linhas, atual = [], ""
    for p in texto.split(" "):
        teste = (atual + " " + p).strip()
        if d.textlength(teste, font=f) <= largura:
            atual = teste
        else:
            linhas.append(atual)
            atual = p
    linhas.append(atual)
    return "\n".join(linhas)


def quadro(f):
    im = Image.new("RGB", (W, H), PAPEL)
    d = ImageDraw.Draw(im)
    rot, grande, medio, texto = fonte("regular", 46), fonte("bold", 104), fonte("bold", 60), fonte("regular", 46)

    if f < 120:  # abertura
        t = digitado("Seu blog\nem um minuto", f, 6, 60)
        d.multiline_text((M, 760), t + (cursor(f) if f < 70 else ""), font=grande, fill=TINTA, spacing=30)
    elif f < 300:  # 1. endereço
        d.text((M, 620), "1. Escolha o endereço", font=rot, fill=FITA_C)
        d.rounded_rectangle((M, 720, W - M, 860), 16, fill=CAIXA)
        nome = digitado("marta", f, 135, 30)
        d.text((M + 40, 755), nome, font=medio, fill=TINTA)
        x = M + 40 + d.textlength(nome, font=medio)
        d.text((x, 755), ".caramujo.blog" if f > 175 else cursor(f), font=medio, fill=CINZA_C)
        if f > 205:
            d.text((M, 920), "Seu blog vai morar em", font=texto, fill=CINZA_C)
            d.text((M, 990), "marta.caramujo.blog", font=medio, fill=TINTA)
    elif f < 570:  # 2. escrever
        d.text((M, 560), "2. Escreva", font=rot, fill=FITA_C)
        d.rounded_rectangle((M, 650, W - M, 1170), 16, fill=CAIXA)
        l1 = digitado("# Carimbos que ninguém fabrica mais", f, 315, 60)
        d.multiline_text((M + 40, 690), quebrar(d, l1, medio, W - 2 * M - 80), font=medio, fill=TINTA, spacing=14)
        l2 = digitado("A fábrica da rua XV fechou em 2019. Sobrou um *carimbo de datas* que vai até 2030.", f, 390, 90)
        d.multiline_text((M + 40, 900), quebrar(d, l2 + cursor(f), texto, W - 2 * M - 80), font=texto, fill=TINTA, spacing=12)
    elif f < 720:  # 3. publicar
        d.text((M, 640), "3. Publique", font=rot, fill=FITA_C)
        d.rounded_rectangle((M, 740, M + 420, 860), 60, fill=TINTA)
        d.text((M + 70, 770), "Publicar", font=medio, fill=PAPEL)
        if f > 615:
            d.text((M, 940), "No ar em", font=texto, fill=CINZA_C)
            d.text((M, 1010), "marta.caramujo.blog", font=medio, fill=TINTA)
    else:  # fecho com a marca
        mf = fonte("bold", 200)
        bb = d.textbbox((0, 0), "@_/", font=mf)
        x = (W - (bb[2] - bb[0])) / 2 - bb[0]
        d.text((x, 760), "@", font=mf, fill=FITA_C)
        d.text((x + d.textlength("@", font=mf), 760), "_/", font=mf, fill=TINTA)
        for i, (t, f2, cor) in enumerate([("caramujo.blog", medio, TINTA), ("link na bio", rot, CINZA_C)]):
            d.text(((W - d.textlength(t, font=f2)) / 2, 1080 + i * 90), t, font=f2, fill=cor)
    return im


pasta = tempfile.mkdtemp()
try:
    for f in range(840):
        quadro(f).save(os.path.join(pasta, f"{f:04d}.png"))
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(pasta, "%04d.png"),
         "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "marca/instagram/03-video.mp4"],
        check=True,
    )
finally:
    shutil.rmtree(pasta)
print("ok")
