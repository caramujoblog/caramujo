#!/usr/bin/env node
// Confere que nada do código, dos estilos ou dos textos do Caramujo veio de outra plataforma.
//
// 1. Procura marcas de identidade proibidas (lista na configuração local).
// 2. Compara trechos: qualquer sequência de 12 fichas (palavras ou símbolos) igual a uma
//    da cópia de referência é listada e faz a conferência falhar, exceto sintaxe pura de HTML/CSS.
// 3. Lista nomes de classes CSS em comum, só para conferência humana.
//
// A configuração fica fora do repositório, em ~/.cache/caramujo/originalidade.json
// (ou no caminho da variável ORIGINALIDADE_CONFIG): { "referencia": "<pasta>", "marcas": ["<regex>", ...] }.
// Sem configuração, a conferência é pulada com um aviso.
// Uso: node scripts/conferir-originalidade.mjs [pasta-de-referencia]

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("..", import.meta.url)); // fileURLToPath decodifica acentos (ex.: "Vídeos")
const CAMINHO_CONFIG = process.env.ORIGINALIDADE_CONFIG ?? join(homedir(), ".cache/caramujo/originalidade.json");
if (!existsSync(CAMINHO_CONFIG)) {
  console.log(`Configuração de originalidade não encontrada em ${CAMINHO_CONFIG}; conferência pulada.`);
  process.exit(0);
}
const CONFIG = JSON.parse(readFileSync(CAMINHO_CONFIG, "utf8"));
const REFERENCIA = process.argv[2] ?? CONFIG.referencia ?? "";

const PASTAS_NOSSAS = ["src", "migrations", "scripts", "test", "e2e", "prototipo", "public"];
const EXTENSOES = new Set([".ts", ".js", ".mjs", ".css", ".html", ".sql", ".py", ".md", ".txt", ".json", ".jsonc"]);
const IGNORAR = new Set(["node_modules", ".git", ".wrangler", "fontes", "geoip"]);
const ESTE_ARQUIVO = "scripts/conferir-originalidade.mjs";

// Marcas de identidade que não podem aparecer no código (vêm da configuração local).
const MARCAS = (CONFIG.marcas ?? []).map((m) => new RegExp(m, "i"));

function listar(pasta) {
  if (!existsSync(pasta)) return [];
  const saida = [];
  for (const nome of readdirSync(pasta)) {
    if (IGNORAR.has(nome)) continue;
    const caminho = join(pasta, nome);
    const info = statSync(caminho);
    if (info.isDirectory()) saida.push(...listar(caminho));
    else if (EXTENSOES.has(extname(nome)) && info.size < 2_000_000) saida.push(caminho);
  }
  return saida;
}

function fichas(texto) {
  // Separa em palavras e símbolos, sem espaços; ignora maiúsculas.
  return texto.toLowerCase().match(/[a-z0-9_À-ÿ]+|[^\sa-z0-9_À-ÿ]/g) ?? [];
}

function janelas(lista, tamanho) {
  const conjunto = new Set();
  for (let i = 0; i + tamanho <= lista.length; i++) conjunto.add(lista.slice(i, i + tamanho).join(" "));
  return conjunto;
}

// Trechos genéricos que aparecem em qualquer página ou código e não indicam cópia.
const COMUNS = [
  'meta name = " viewport " content = " width = device - width , initial - scale = 1 "',
  'meta charset = " utf - 8 "',
  "< ! doctype html >",
  'xml version = " 1 . 0 " encoding = " utf - 8 "',
];

// Vocabulário de sintaxe HTML, CSS e expressões comuns. Um trecho feito só dessas palavras (mais números e sinais)
// é estrutura que qualquer site escreve igual, como <meta name="viewport" ...> ou o padrão de texto oculto;
// não conta como cópia. Basta uma palavra fora desta lista para o trecho ser comparado.
const SINTAXE = new Set(`a p li ul ol div span form method post get action input type hidden name label for button table tr td th
thead tbody tfoot caption meta charset utf content viewport width device initial scale link rel alternate stylesheet application
atom xml rss json html head body style script title property og http https www w3 org svg viewbox xmlns data image png jpeg
class id href src alt nav header footer main section article h1 h2 h3 h4 details summary small strong em time datetime
display flex grid block inline none template columns rows repeat auto fill fit minmax justify align items self space between
center start end position absolute relative fixed top left right bottom height max min overflow hidden clip path inset white
nowrap pre wrap list padding margin media prefers color scheme dark light root px em rem ch vh vw gap font size weight line
border background solid transparent var calc d s w value checked selected text textarea select option
checkbox radio email password url number feed`.split(/\s+/));
const soSintaxe = (janela) => janela.split(" ").every((f) => SINTAXE.has(f) || /^\d+(px|em|rem|ch|vh|vw)?$/.test(f) || !/[a-zà-ÿ]/.test(f));

let falhou = false;
// Confere o que vai para o repositório: os arquivos que o git acompanha ou que estão no commit.
// Material de trabalho fora do git (por exemplo, um protótipo de referência) não entra.
function doGit() {
  try {
    const saida = execFileSync("git", ["ls-files", "-z", "--", ...PASTAS_NOSSAS], { cwd: RAIZ, encoding: "utf8" });
    return saida
      .split("\0")
      .filter((rel) => rel && EXTENSOES.has(extname(rel)) && !rel.split("/").some((parte) => IGNORAR.has(parte)))
      .map((rel) => join(RAIZ, rel))
      .filter((caminho) => existsSync(caminho) && statSync(caminho).size < 2_000_000);
  } catch {
    return null;
  }
}
const nossos = doGit() ?? PASTAS_NOSSAS.flatMap((p) => listar(join(RAIZ, p)));

// 1. Marcas. A única exceção é o crédito à inspiração, num arquivo só e curto, para não virar porta aberta.
const CREDITO = "src/site/credito.ts";
const comMarca = [];
for (const arquivo of nossos) {
  const rel = relative(RAIZ, arquivo);
  if (rel === ESTE_ARQUIVO) continue;
  if (rel === CREDITO && statSync(arquivo).size < 1500) continue;
  const texto = readFileSync(arquivo, "utf8");
  for (const marca of MARCAS) if (marca.test(texto)) comMarca.push(`${rel}: ${marca}`);
}
if (comMarca.length) {
  falhou = true;
  console.log("Marcas proibidas encontradas:");
  for (const linha of comMarca) console.log("  " + linha);
} else {
  console.log("Marcas proibidas: nenhuma.");
}

// 2. Trechos iguais
if (!existsSync(REFERENCIA)) {
  console.log(`Cópia de referência não encontrada em ${REFERENCIA}; comparação de trechos pulada.`);
} else {
  const deles = listar(REFERENCIA).filter((a) => !a.includes(`${"/"}migrations${"/"}`));
  const TAMANHO = 12;
  const banco = new Set();
  for (const arquivo of deles) for (const j of janelas(fichas(readFileSync(arquivo, "utf8")), TAMANHO)) banco.add(j);
  const comuns = new Set(COMUNS.flatMap((c) => [...janelas(c.split(" "), TAMANHO)]));
  let total = 0;
  for (const arquivo of nossos) {
    const rel = relative(RAIZ, arquivo);
    if (rel === ESTE_ARQUIVO) continue;
    const iguais = [...janelas(fichas(readFileSync(arquivo, "utf8")), TAMANHO)].filter((j) => banco.has(j) && !comuns.has(j) && !soSintaxe(j));
    if (iguais.length) {
      total += iguais.length;
      console.log(`Trechos iguais em ${rel}: ${iguais.length}`);
      for (const j of iguais.slice(0, 3)) console.log("    " + j);
    }
  }
  console.log(`Trechos de ${TAMANHO} fichas iguais à referência: ${total}.`);
  if (total > 0) falhou = true;

  // 3. Classes CSS em comum (só informativo)
  const classes = (texto) => new Set([...texto.matchAll(/class(?:Name)?="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)).filter(Boolean));
  const delesClasses = new Set(deles.flatMap((a) => [...classes(readFileSync(a, "utf8"))]));
  const emComum = [...new Set(nossos.flatMap((a) => [...classes(readFileSync(a, "utf8"))]))].filter((c) => delesClasses.has(c) && !c.includes("${"));
  console.log(`Classes CSS com o mesmo nome (conferir à mão; nomes genéricos são esperados): ${emComum.join(", ") || "nenhuma"}.`);
}

if (falhou) {
  console.log("\nORIGINALIDADE: FALHOU. Reescreva os trechos acima antes de fazer commit.");
  process.exit(1);
}
console.log("\nORIGINALIDADE: OK.");
