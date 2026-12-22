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

# 10. Código aberto (carrossel)
post("10-1.png", True, [("O Caramujo tem código aberto", "bold", 84, "tinta"), ("deslize »", "regular", 40, "cinza")], True)
post("10-2.png", True, [("Dá para conferir.", "bold", 72, "fita"), ("Quando dizemos que as páginas não têm rastreador nem anúncio, qualquer pessoa que entende de código pode ir lá e ver.", "regular", 46, "tinta")])
post("10-3.png", True, [("Não depende de uma pessoa só.", "bold", 72, "fita"), ("O código é público, e os seus textos saem com um clique, em Markdown.", "regular", 46, "tinta")])
post("10-4.png", True, [("Feito com ajuda de IA.", "bold", 72, "fita"), ("O código foi escrito com o Claude Code e está aberto justamente para quem entende poder ler, criticar e sugerir.", "regular", 46, "tinta")])
post("10-5.png", False, [("O código está em", "regular", 44, "cinza"), ("github.com/ caramujoblog/ caramujo", "bold", 68, "tinta"), ("Licença AGPL-3.0", "regular", 40, "cinza")], True)

# 11. Proposta de escrita nº 2
post("11.png", False, [("Proposta de escrita nº 2", "regular", 40, "fita"), ("Um objeto que atravessou o ano com você.", "bold", 76, "tinta"), ("Escreva no seu blog e mande o link para @caramujo.blog. Os textos escolhidos vão ao Varal.", "regular", 38, "cinza")])


def story(nome, partes):
    """Story 1080x1920 no fundo grafite, para os destaques."""
    W, H = 1080, 1920
    im, d = tela(True, W, H)
    marca(d, 100, 330, 70, True)  # abaixo da faixa do nome do perfil no story
    cores = {"tinta": CLARO, "cinza": CINZA_E, "fita": FITA_E}
    bloco(d, [(t, p, s, cores[c]) for t, p, s, c in partes], W, H)
    rodape(d, True, W, H - 230)  # acima da barra de resposta
    salvar(im, nome)


# Stories do destaque "Comece aqui" (o link para caramujo.blog entra como figurinha, no app)
story("story-comece-1.png", [("O Caramujo é um lugar para manter blog de texto.", "bold", 76, "tinta"), ("Sem anúncios, sem curtidas, sem rastreadores.", "regular", 46, "cinza")])
story("story-comece-2.png", [("Seu blog em um minuto", "bold", 76, "fita"), ("1. escolha o endereço\n2. escreva\n3. publique", "regular", 56, "tinta")])
story("story-comece-3.png", [("Grátis e sem prazo.", "bold", 76, "tinta"), ("Seus textos saem com você num clique, quando quiser.", "regular", 46, "cinza"), ("caramujo.blog", "bold", 60, "fita")])

def obra_com_citacao(nome, obra, citacao, referencia, credito, tam_citacao=56):
    """Post do Acervo no estilo de cartão de citação: obra de arte em cima, citação em Garamond embaixo.
    Foge do grafite e do papel liso dos outros posts; a marca fica pequena no rodapé."""
    W, H = 1080, 1350
    FUNDO, TEXTO, APAGADO = (242, 236, 225), (38, 34, 30), (120, 110, 98)
    im = Image.new("RGB", (W, H), FUNDO)
    d = ImageDraw.Draw(im)
    gar = lambda estilo, tam: ImageFont.truetype(f"/usr/share/fonts/truetype/ebgaramond/EBGaramond12-{estilo}.ttf", tam)
    quadro = Image.open(obra).convert("RGB")
    escala = min(700 / quadro.height, 900 / quadro.width)  # retrato ou paisagem cabem na mesma área
    quadro = quadro.resize((round(quadro.width * escala), round(quadro.height * escala)), Image.LANCZOS)
    alt = quadro.height
    x = (W - quadro.width) // 2
    im.paste(quadro, (x, 90))
    d.rectangle((x - 1, 89, x + quadro.width, 90 + alt), outline=(205, 196, 182))
    y = 90 + alt + 60
    for texto, f, cor, entre in [(citacao, gar("Italic", tam_citacao), TEXTO, round(tam_citacao * 1.25)), (referencia, gar("Regular", 32), TEXTO, 44)]:
        for linha in quebrar(d, texto, f, W - 200):
            d.text(((W - d.textlength(linha, font=f)) / 2, y), linha, font=f, fill=cor)
            y += entre
        y += 18
    f = gar("Italic", 24)
    for linha in quebrar(d, credito, f, W - 240):
        d.text(((W - d.textlength(linha, font=f)) / 2, y), linha, font=f, fill=APAGADO)
        y += 32
    fm = fonte("bold", 30)
    d.text((80, H - 80), "@", font=fm, fill=FITA_C)
    d.text((80 + d.textlength("@", font=fm), H - 80), "_/", font=fm, fill=TINTA)
    fr = fonte("regular", 24)
    t = "acervo.caramujo.blog"
    d.text((W - 80 - d.textlength(t, font=fr), H - 74), t, font=fr, fill=APAGADO)
    salvar(im, nome)


# 12. Montaigne, do Acervo, com o retrato de c. 1578
obra_com_citacao(
    "12-montaigne.png",
    "conteudo/acervo/imagens/montaigne-retrato-c1578.jpg",
    "“Assim, leitor, sou eu mesmo\na matéria do meu livro.”",
    "Michel de Montaigne, Ensaios, “Ao leitor”, 1580",
    "Retrato de Montaigne, c. 1578, autor desconhecido (atribuído a Daniel Dumonstier). Musée Condé, Chantilly. Domínio público.",
)

# 13. Rousseau, do Acervo, com a gravura de Hartmann
obra_com_citacao(
    "13-rousseau.png",
    "conteudo/acervo/imagens/ilha-de-sao-pedro-hartmann-1790.jpg",
    "“De que se goza numa situação assim?\nDe nada exterior a si, de nada senão\nde si mesmo e da própria existência.”",
    "Jean-Jacques Rousseau, Os devaneios do caminhante solitário,\nQuinta Caminhada, 1782",
    "Johann Joseph Hartmann, a ilha de São Pedro vista do sudoeste, 1790. Biblioteca Nacional Suíça, Coleção Gugelmann. Domínio público.",
    tam_citacao=50,
)

# 14. Thoreau, do Acervo, com a pintura de Durand
obra_com_citacao(
    "14-thoreau.png",
    "conteudo/acervo/imagens/durand-no-bosque-1855.jpg",
    "“Por que havemos de viver com tanta\npressa e desperdício de vida?”",
    "Henry David Thoreau, Walden, ou A vida nos bosques, 1854",
    "Asher Brown Durand, No bosque (In the Woods), 1855. The Metropolitan Museum of Art, Nova York. Domínio público.",
    tam_citacao=52,
)

def story_obra(nome, obra, citacao, referencia, endereco, tam_citacao=50):
    """Story 1080x1920 no mesmo papel dos cartões do Acervo: obra, citação e o endereço do texto inteiro.
    Deixa livres as faixas de cima (nome do perfil) e de baixo (barra de resposta)."""
    W, H = 1080, 1920
    FUNDO, TEXTO, APAGADO = (242, 236, 225), (38, 34, 30), (120, 110, 98)
    im = Image.new("RGB", (W, H), FUNDO)
    d = ImageDraw.Draw(im)
    gar = lambda estilo, tam: ImageFont.truetype(f"/usr/share/fonts/truetype/ebgaramond/EBGaramond12-{estilo}.ttf", tam)
    quadro = Image.open(obra).convert("RGB")
    # A figurinha de link do Business Suite entra no centro do story (y de ~890 a ~1020) e não dá para arrastar:
    # a obra fica acima dessa faixa e o texto começa abaixo dela.
    escala = min(560 / quadro.height, 900 / quadro.width)
    quadro = quadro.resize((round(quadro.width * escala), round(quadro.height * escala)), Image.LANCZOS)
    x, y0 = (W - quadro.width) // 2, 850 - quadro.height
    im.paste(quadro, (x, y0))
    d.rectangle((x - 1, y0 - 1, x + quadro.width, y0 + quadro.height), outline=(205, 196, 182))
    y = 1075
    for texto, f, entre in [(citacao, gar("Italic", tam_citacao), round(tam_citacao * 1.26)), (referencia, gar("Regular", 32), 44)]:
        for linha in quebrar(d, texto, f, W - 180):
            d.text(((W - d.textlength(linha, font=f)) / 2, y), linha, font=f, fill=TEXTO)
            y += entre
        y += 20
    fr, fb = fonte("regular", 30), fonte("bold", 34)
    y = max(y + 20, 1440)
    chamada = "Leia o texto inteiro no Acervo:"
    d.text(((W - d.textlength(chamada, font=fr)) / 2, y), chamada, font=fr, fill=APAGADO)
    # Endereço longo quebra depois do domínio, em vez de encolher até ficar ilegível.
    linhas = [endereco] if d.textlength(endereco, font=fb) <= W - 160 else [endereco[: endereco.index("/") + 1], endereco[endereco.index("/") + 1 :]]
    for i, linha in enumerate(linhas):
        d.text(((W - d.textlength(linha, font=fb)) / 2, y + 50 + i * 46), linha, font=fb, fill=FITA_C)
    fm = fonte("bold", 30)
    d.text((80, H - 330), "@", font=fm, fill=FITA_C)
    d.text((80 + d.textlength("@", font=fm), H - 330), "_/", font=fm, fill=TINTA)
    t2 = "@caramujo.blog"
    fr2 = fonte("regular", 24)
    d.text((W - 80 - d.textlength(t2, font=fr2), H - 324), t2, font=fr2, fill=APAGADO)
    salvar(im, nome)


# Semana de 22 a 28/12/2026: um texto do Acervo por dia, com post no feed e story com o endereço.
SEMANA = [
    ("15-florbela", "bastien-lepage-joana-darc-1879", "ser-poeta",
     "“Ser poeta é ser mais alto, é ser maior\nDo que os homens! Morder como quem beija!”",
     "Florbela Espanca, “Ser poeta”, Charneca em flor, 1931",
     "Jules Bastien-Lepage, Joana d’Arc, 1879. The Metropolitan Museum of Art, Nova York. Domínio público.", 50),
    ("16-woolf", "hammershoi-luar-strandgade-1900", "um-quarto-so-seu",
     "“Tranquem as suas bibliotecas, se quiserem;\nmas não há portão, nem fechadura, nem trinco\nque vocês possam pôr na liberdade da minha mente.”",
     "Virginia Woolf, Um quarto só seu, 1929",
     "Vilhelm Hammershøi, Luar, Strandgade 30, 1900–1906. The Metropolitan Museum of Art, Nova York. Domínio público.", 44),
    ("17-machado", "la-tour-madalena-penitente-1640", "missa-do-galo",
     "“Os minutos voavam, ao contrário do que\ncostumam fazer, quando são de espera.”",
     "Machado de Assis, “Missa do galo”, 1894",
     "Georges de La Tour, Madalena penitente, c. 1640. The Metropolitan Museum of Art, Nova York. Domínio público.", 50),
    ("18-caeiro", "van-gogh-girassois-1887", "o-meu-olhar-e-nitido-como-um-girassol",
     "“Sinto-me nascido a cada momento\nPara a eterna novidade do Mundo...”",
     "Alberto Caeiro (Fernando Pessoa), O guardador de rebanhos, II",
     "Vincent van Gogh, Girassóis, 1887. The Metropolitan Museum of Art, Nova York. Domínio público.", 52),
    ("19-nietzsche", "friedrich-dois-homens-lua-1825", "o-maior-dos-pesos",
     "“A eterna ampulheta da existência será sempre\nvirada outra vez, e tu com ela,\npoeirinha da poeira!”",
     "Friedrich Nietzsche, A gaia ciência, aforismo 341, 1882",
     "Caspar David Friedrich, Dois homens contemplando a lua, c. 1825–1830. The Metropolitan Museum of Art, Nova York. Domínio público.", 46),
    ("20-emerson", "cole-curva-do-rio-1836", "confia-em-ti-mesmo",
     "“Confia em ti mesmo: todo coração\nvibra com essa corda de ferro.”",
     "Ralph Waldo Emerson, “Confiança em si”, 1841",
     "Thomas Cole, A curva do rio (vista do monte Holyoke depois de uma tempestade), 1836. The Metropolitan Museum of Art, Nova York. Domínio público.", 52),
    ("21-kant", "rembrandt-aristoteles-homero-1653", "ousa-saber",
     "“Sapere aude! Tem coragem de te servir\ndo teu próprio entendimento!”",
     "Immanuel Kant, “O que é o Esclarecimento?”, 1784",
     "Rembrandt, Aristóteles com um busto de Homero, 1653. The Metropolitan Museum of Art, Nova York. Domínio público.", 52),
]
for nome, obra, slug, citacao, ref, credito, tam in SEMANA:
    arquivo = f"conteudo/acervo/imagens/{obra}.jpg"
    obra_com_citacao(f"{nome}.png", arquivo, citacao, ref, credito, tam_citacao=tam)
    story_obra(f"story-{nome}.png", arquivo, citacao, ref, f"acervo.caramujo.blog/{slug}", tam_citacao=min(tam, 48) if tam < 50 else 50)

# Story do Thoreau (post 14), remarcado para a semana de Natal
story_obra("story-14-thoreau.png", "conteudo/acervo/imagens/durand-no-bosque-1855.jpg",
           "“Por que havemos de viver com tanta\npressa e desperdício de vida?”",
           "Henry David Thoreau, Walden, ou A vida nos bosques, 1854",
           "acervo.caramujo.blog/por-que-viver-com-tanta-pressa", tam_citacao=48)

for i, t in enumerate(["Comece aqui", "Varal", "Propostas", "Diário", "Concha"], 1):
    destaque(f"destaque-{i}-{t.split()[0].lower()}.png", t)

# Folha de contato: a grade do perfil (3 colunas, o post 9 no topo, como o Instagram mostra)
capas = ["09.png", "08.png", "07.png", "06.png", "05-1.png", "04.png", "03-capa-video.png", "02.png", "01-1.png"]
folha = Image.new("RGB", (3 * 360 + 20, 3 * 450 + 20), (200, 200, 200))
for i, n in enumerate(capas):
    folha.paste(Image.open(os.path.join(SAIDA, n)).resize((360, 450)), ((i % 3) * 370, (i // 3) * 460))
folha.save(os.path.join(SAIDA, "grade.png"), optimize=True)
print("ok")
