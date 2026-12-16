# Gera as imagens do Instagram do Caramujo (posts 1080x1350 e capas de destaque 1080x1920).
# Uso: python3 marca/gerar_instagram.py  (a partir da pasta do projeto; saída em marca/instagram/)
import io
import os
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

SAIDA = "marca/instagram"
GRAFITE, PAPEL = (43, 42, 39), (251, 251, 249)
CLARO, TINTA = (230, 230, 227), (27, 26, 24)
CINZA_E, CINZA_C = (170, 169, 164), (110, 108, 102)
FITA_E, FITA_C = (240, 122, 112), (179, 38, 30)
_cache = {}


def fonte(peso, tam):
    chave = (peso, tam)
    if chave not in _cache:
        f = TTFont(f"public/fontes/courier-prime-{peso}.woff2")
        f.flavor = None
        b = io.BytesIO()
        f.save(b)
        b.seek(0)
        _cache[chave] = ImageFont.truetype(b, tam)
    return _cache[chave]


def quebrar(d, texto, f, largura):
    linhas = []
    for par in texto.split("\n"):
        atual = ""
        for p in par.split(" "):
            teste = (atual + " " + p).strip()
            if d.textlength(teste, font=f) <= largura:
                atual = teste
            else:
                linhas.append(atual)
                atual = p
        linhas.append(atual)
    return linhas


def tela(escuro, W=1080, H=1350):
    im = Image.new("RGB", (W, H), GRAFITE if escuro else PAPEL)
    return im, ImageDraw.Draw(im)


def marca(d, x, y, tam, escuro):
    f = fonte("bold", tam)
    d.text((x, y), "@", font=f, fill=FITA_E if escuro else FITA_C)
    d.text((x + d.textlength("@", font=f), y), "_/", font=f, fill=CLARO if escuro else TINTA)


def rodape(d, escuro, W=1080, H=1350):
    marca(d, 80, H - 120, 40, escuro)
    f = fonte("regular", 30)
    t = "@caramujo.blog"
    d.text((W - 80 - d.textlength(t, font=f), H - 112), t, font=f, fill=CINZA_E if escuro else CINZA_C)


def bloco(d, partes, W=1080, H=1350, margem=100):
    """partes: lista de (texto, peso, tamanho, cor), desenhada de cima para baixo e centrada na vertical."""
    linhas = []
    for texto, peso, tam, cor in partes:
        f = fonte(peso, tam)
        for l in quebrar(d, texto, f, W - 2 * margem):
            linhas.append((l, f, cor, int(tam * 1.35)))
        linhas.append(("", f, cor, int(tam * 0.6)))
    y = (H - sum(a for *_, a in linhas)) / 2 - 40
    for l, f, cor, a in linhas:
        d.text((margem, y), l, font=f, fill=cor)
        y += a


def salvar(im, nome):
    im.save(os.path.join(SAIDA, nome), optimize=True)


def post(nome, escuro, partes, com_marca_no_topo=False):
    im, d = tela(escuro)
    if com_marca_no_topo:
        marca(d, 100, 120, 70, escuro)
    cores = {"tinta": CLARO, "cinza": CINZA_E, "fita": FITA_E} if escuro else {"tinta": TINTA, "cinza": CINZA_C, "fita": FITA_C}
    bloco(d, [(t, p, s, cores[c]) for t, p, s, c in partes])
    rodape(d, escuro)
    salvar(im, nome)


def destaque(nome, titulo):
    W, H = 1080, 1920
    im, d = tela(True, W, H)
    f = fonte("bold", 260)
    bb = d.textbbox((0, 0), "@_/", font=f)
    x = (W - (bb[2] - bb[0])) / 2 - bb[0]
    y = H / 2 - (bb[3] - bb[1]) / 2 - bb[1] - 80
    marca(d, x, y, 260, True)
    ft = fonte("regular", 64)
    d.text(((W - d.textlength(titulo, font=ft)) / 2, H / 2 + 120), titulo, font=ft, fill=CINZA_E)
    salvar(im, nome)


os.makedirs(SAIDA, exist_ok=True)

# 1. Por que um caramujo? (carrossel)
post("01-1.png", True, [("Por que um caramujo?", "bold", 88, "tinta"), ("deslize »", "regular", 40, "cinza")], True)
post("01-2.png", True, [("Ele anda devagar.", "bold", 72, "fita"), ("Escrever também pede tempo. Aqui não tem pressa nem contador de curtidas.", "regular", 46, "tinta")])
post("01-3.png", True, [("Ele carrega a casa.", "bold", 72, "fita"), ("Seus textos são seus. Um clique e tudo sai do Caramujo com você, em Markdown.", "regular", 46, "tinta")])
post("01-4.png", True, [("Ele deixa rastro.", "bold", 72, "fita"), ("Cada texto ganha um endereço que não muda. Crie o seu blog em caramujo.blog", "regular", 46, "tinta")])
# 2. Frase da marca
post("02.png", False, [("Escreva devagar, deixe seu rastro.", "bold", 84, "tinta")], True)
# 3. Capa do vídeo
post("03-capa-video.png", False, [("Seu blog em um minuto", "bold", 84, "tinta"), ("escolha o endereço, escreva, publique", "regular", 40, "cinza")], True)
# 4. Proposta de escrita
post("04.png", False, [("Proposta de escrita nº 1", "regular", 40, "fita"), ("Uma carta para alguém que não vai ler.", "bold", 76, "tinta"), ("Escreva no seu blog e mande o link para @caramujo.blog. As melhores vão ao Varal.", "regular", 38, "cinza")])
# 5. O que o Caramujo não tem (carrossel)
post("05-1.png", True, [("O que o Caramujo não tem", "bold", 84, "tinta"), ("deslize »", "regular", 40, "cinza")], True)
post("05-2.png", True, [("sem anúncios\nsem curtidas\nsem rastreadores\nsem algoritmo", "bold", 68, "fita")])
post("05-3.png", True, [("No lugar disso:", "regular", 44, "cinza"), ("o seu texto, quem lê e um endereço que é seu.", "bold", 68, "tinta")])
# 6. Frase em domínio público
post("06.png", False, [("“A perda mais vergonhosa é a que acontece por descuido.”", "bold", 70, "tinta"), ("Sêneca, Cartas a Lucílio, I · acervo.caramujo.blog", "regular", 34, "cinza")])
# 7. Frase de Pascal (do Acervo), no lugar do diário de bordo
post("07.png", False, [("“O homem não passa de um caniço, o mais fraco da natureza, mas é um caniço que pensa.”", "bold", 64, "tinta"), ("Pascal, Pensamentos, 347 · acervo.caramujo.blog", "regular", 34, "cinza")])
# 8. Exportação
post("08.png", False, [("Sua casa vai com você.", "bold", 84, "tinta"), ("Exportação em Markdown, em qualquer plano, a qualquer hora.", "regular", 42, "cinza")], True)
# 9. Chamada para o Varal
post("09.png", True, [("Procuramos os primeiros autores do Varal", "bold", 76, "tinta"), ("Crie seu blog, publique um texto e mande o link. Os primeiros vão ao Varal.", "regular", 42, "cinza")], True)

for i, t in enumerate(["Comece aqui", "Varal", "Propostas", "Diário", "Concha"], 1):
    destaque(f"destaque-{i}-{t.split()[0].lower()}.png", t)

# Folha de contato: a grade do perfil (3 colunas, o post 9 no topo, como o Instagram mostra)
capas = ["09.png", "08.png", "07.png", "06.png", "05-1.png", "04.png", "03-capa-video.png", "02.png", "01-1.png"]
folha = Image.new("RGB", (3 * 360 + 20, 3 * 450 + 20), (200, 200, 200))
for i, n in enumerate(capas):
    folha.paste(Image.open(os.path.join(SAIDA, n)).resize((360, 450)), ((i % 3) * 370, (i // 3) * 460))
folha.save(os.path.join(SAIDA, "grade.png"), optimize=True)
print("ok")
