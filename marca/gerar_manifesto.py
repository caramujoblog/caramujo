# Carrossel do manifesto (1080x1350): cada lâmina usa um tema do Caramujo, com a fonte e as cores dele.
# Uso: python3 marca/gerar_manifesto.py  (a partir da pasta do projeto). Saída: marca/instagram/manifesto-*.png
import io
import os
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ARQ = {
    ("courier", "regular"): "courier-prime-regular", ("courier", "bold"): "courier-prime-bold",
    ("baskerville", "regular"): "libre-baskerville-regular", ("baskerville", "italic"): "libre-baskerville-italic",
    ("elite", "regular"): "special-elite-regular",
}
_cache = {}


def fonte(familia, peso, tam):
    chave = (familia, peso, tam)
    if chave not in _cache:
        f = TTFont(f"public/fontes/{ARQ[(familia, peso)]}.woff2")
        f.flavor = None
        b = io.BytesIO()
        f.save(b)
        b.seek(0)
        _cache[chave] = ImageFont.truetype(b, tam)
    return _cache[chave]


def hexa(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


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
    return linhas


def lamina(nome, tema, papel, tinta, fita, familia, peso, tam, texto, centro=False, margem=110, sobre="", margem_caderno=False):
    W, H = 1080, 1350
    im = Image.new("RGB", (W, H), hexa(papel))
    d = ImageDraw.Draw(im)
    esq = margem
    if margem_caderno:
        d.line((150, 0, 150, H), fill=hexa(fita), width=4)
        esq = 200
    largura = W - esq - margem
    partes = []
    if sobre:
        partes.append((sobre, fonte("courier", "regular", 38), hexa(fita), 1.4))
    partes.append((texto, fonte(familia, peso, tam), hexa(tinta), 1.45))
    blocos = []
    for t, ff, cor, entre in partes:
        for l in quebrar(d, t, ff, largura):
            blocos.append((l, ff, cor, int(ff.size * entre)))
        blocos.append(("", ff, cor, int(ff.size * 0.7)))
    y = (H - sum(a for *_, a in blocos)) / 2 - 30
    for l, ff, cor, a in blocos:
        x = (W - d.textlength(l, font=ff)) / 2 if centro else esq
        d.text((x, y), l, font=ff, fill=cor)
        y += a
    pe = fonte("courier", "regular", 30)
    d.text((esq, H - 110), f"tema {tema}", font=pe, fill=hexa(fita))
    t = "@caramujo.blog"
    d.text((W - margem - d.textlength(t, font=pe), H - 110), t, font=pe, fill=hexa(tinta))
    im.save(f"marca/instagram/{nome}", optimize=True)


os.makedirs("marca/instagram", exist_ok=True)
lamina("manifesto-1.png", "Datilografado", "#fbfbf9", "#1b1a18", "#b3261e", "courier", "bold", 96, "Manifesto do Caramujo")
lamina("manifesto-2.png", "Carbono", "#10131c", "#d8deef", "#91a6ff", "courier", "regular", 66,
       "Escrever, para nós, é antes de tudo uma maneira de demorar-se.")
lamina("manifesto-3.png", "Mimeógrafo", "#fafafa", "#45266f", "#7d3cbd", "courier", "bold", 58,
       "O texto que nasce devagar não chega atrasado; chega depois de ter sido pensado, refeito e sentido.", centro=True)
lamina("manifesto-4.png", "Caderno", "#fdfdfa", "#1d2433", "#c2362b", "courier", "regular", 54,
       "Quem escreve para dizer algo escreve primeiro para si, e só depois descobre que outras pessoas podem se reconhecer naquilo.",
       margem_caderno=True)
lamina("manifesto-5.png", "Livro", "#faf8f4", "#2a241e", "#8c3a1b", "baskerville", "italic", 60,
       "A casa é o texto, que pertence a quem o escreveu e pode ser levado inteiro para onde se quiser.")
lamina("manifesto-6.png", "Máquina antiga", "#15140f", "#e9e4d8", "#ea7a6c", "elite", "regular", 68,
       "Quem escreve aqui não está numa disputa, está numa conversa que pode durar anos.", centro=True)
lamina("manifesto-7.png", "Datilografado", "#141413", "#e6e6e3", "#f07a70", "courier", "bold", 64,
       "O manifesto inteiro está no Rastro: rastro.caramujo.blog", sobre="leia com calma")

ims = [Image.open(f"marca/instagram/manifesto-{i}.png").resize((270, 338)) for i in range(1, 8)]
folha = Image.new("RGB", (7 * 280, 338), (150, 150, 150))
for i, im in enumerate(ims):
    folha.paste(im, (i * 280, 0))
folha.save("marca/instagram/manifesto-previa.png", optimize=True)
print("ok")
