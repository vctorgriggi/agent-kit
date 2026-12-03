#!/usr/bin/env node
// checar-contrato: confere se o AGENTS.md de um projeto ainda descreve o
// repositório, nas partes que dá para checar sem ler o código:
//   1. cada caminho da árvore da seção de estrutura existe, exatamente;
//   2. cada caminho citado em crase no texto existe, inteiro ou como sufixo
//      de um caminho do repositório (um nome solto casa em qualquer pasta);
//   3. o arquivo cabe em 150 linhas de até 100 colunas (linha longa conta
//      como várias);
//   4. não há CLAUDE.md, .claude/CLAUDE.md ou CLAUDE.local.md aqui ou acima
//      que faça o Claude Code ignorar o AGENTS.md. Um CLAUDE.md contendo só
//      `@AGENTS.md` no mesmo diretório é aceito; ~/.claude/CLAUDE.md não conta.
// Só o AGENTS.md da raiz; contratos de pacote não são lidos.
// Zero dependências. Uso: node checar-contrato.mjs [diretório]
//                         node checar-contrato.mjs --version
// Exit: 0 sem achado; 1 com qualquer achado; 2 sem AGENTS.md ou erro de uso.
// Quem copia este arquivo para o CI de um projeto compara a versão com a
// última release do agent-kit para saber se a cópia ficou para trás.

const VERSAO = "0.1.0";

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const LIMITE = 150;
const IGNORADOS = new Set([".git", "node_modules", "dist", "build", "out", ".next", "coverage", "vendor", "target", ".venv", "venv", "__pycache__"]);
const EXTENSOES = /\.(m?[jt]sx?|c[jt]s|md|mdx|json|ya?ml|toml|sh|zsh|py|rb|go|rs|swift|kt|java|php|css|scss|html|sql|txt|xml|plist|cfg|ini|lock|example)$/i;
const SECAO_ESTRUTURA = /estrutura|structure|árvore|arvore|layout|pastas|folders|m[óo]dulos|modules|organiza/i;
const LINGUAGENS_DE_TEXTO = new Set(["", "text", "txt", "tree", "plain"]);

const arg = process.argv[2];
if (arg === "--help" || arg === "-h") {
  console.log("uso: node checar-contrato.mjs [diretório]\nexit: 0 sem achado; 1 com achado; 2 sem AGENTS.md");
  process.exit(0);
}
if (arg === "--version") {
  console.log(`agent-kit checar-contrato ${VERSAO}`);
  process.exit(0);
}
const raiz = path.resolve(arg ?? ".");
const contrato = path.join(raiz, "AGENTS.md");
if (!existsSync(contrato)) {
  console.error(`erro: ${contrato} não existe`);
  process.exit(2);
}

const achados = [];
const achar = (linha, msg) => achados.push(linha ? `AGENTS.md:${linha} ${msg}` : msg);

// Todos os caminhos do repositório, relativos e com "/", para casar sufixo.
const caminhos = [];
const diretorios = new Set();
(function andar(dir, rel) {
  let entradas;
  try { entradas = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entradas) {
    if (IGNORADOS.has(e.name) || e.isSymbolicLink()) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    caminhos.push(r);
    if (e.isDirectory()) { diretorios.add(e.name); andar(path.join(dir, e.name), r); }
  }
})(raiz, "");

const limpar = (t) => t.replace(/[:#].*$/, "").replace(/^\.\//, "").replace(/\/$/, "");
const existeExato = (t) => !limpar(t) || existsSync(path.join(raiz, limpar(t)));
const ehDir = (t) => { try { return statSync(path.join(raiz, limpar(t))).isDirectory(); } catch { return false; } };
const existeSufixo = (t) => {
  const l = limpar(t);
  return !l || existsSync(path.join(raiz, l)) || caminhos.some((c) => c === l || c.endsWith(`/${l}`));
};

// Candidato a caminho no texto: token em crase sem espaço, com "/" ou extensão
// conhecida, que não é URL, rota absoluta, flag, variável, placeholder,
// reticência, número nem identificador com ponto (req.body). Token sem
// extensão conhecida só conta se o primeiro segmento é uma pasta do
// repositório (src/x conta; next/navigation e api/pedidos não). `.env*` é
// ignorado pelo git por desenho e nunca acusa.
const ehCaminho = (t) => {
  if (/\s/.test(t) || /^(https?:|\/|[-$@<*~]|\.{1,2}$)/.test(t) || /[<>{}|*…]|\.\.\./.test(t) || /^[\d.]+$/.test(t)) return false;
  if (/^\.env/.test(t)) return false;
  if (EXTENSOES.test(limpar(t))) return true;
  if (!t.includes("/")) return false;
  const primeiro = t.replace(/^\.\//, "").split("/")[0];
  return diretorios.has(primeiro) || existsSync(path.join(raiz, primeiro));
};

const texto = readFileSync(contrato, "utf8");
const linhas = texto.replace(/\r?\n$/, "").split(/\r?\n/);

let bloco = null; // null fora de bloco; senão a linguagem do bloco ("" quando não há)
let secaoEstrutura = false;
const pilha = []; // [{recuo, nome}] da árvore em Estrutura
let primeiraDaArvore = true;

linhas.forEach((linha, i) => {
  const n = i + 1;
  const abre = linha.match(/^\s*(```|~~~)\s*(\w*)/);
  if (abre) { bloco = bloco === null ? abre[2].toLowerCase() : null; pilha.length = 0; primeiraDaArvore = true; return; }
  if (bloco === null && /^#{1,6}\s/.test(linha)) {
    secaoEstrutura = SECAO_ESTRUTURA.test(linha);
    return;
  }
  if (bloco !== null) {
    if (!secaoEstrutura || !LINGUAGENS_DE_TEXTO.has(bloco)) return;
    // Árvore comentada: primeiro token da linha, composto pela indentação.
    // Glifos Unicode e ASCII (│├└─, |, `, +, -) viram espaço.
    const limparGlifos = (l) => l.replace(/\t/g, "    ").replace(/[│├└─]/g, " ").replace(/^(\s*)(?:[|`+]|-{2,})(?=[\s-])/, (s) => " ".repeat(s.length)).replace(/^(\s*)[|`+]?-+\s/, (s) => " ".repeat(s.length));
    const semGlifo = limparGlifos(linha);
    const m = semGlifo.match(/^(\s*)([^\s#]+)/);
    if (!m) return;
    const recuo = m[1].length;
    let nome = m[2];
    // Só é árvore se a primeira linha útil parece uma: termina em "/" ou a
    // linha seguinte está mais indentada. Fence que não parece árvore é prosa.
    if (primeiraDaArvore) {
      const proxima = linhas[i + 1] ? limparGlifos(linhas[i + 1]).match(/^(\s*)\S/) : null;
      const pareceArvore = nome.endsWith("/") || (proxima && proxima[1].length > recuo);
      primeiraDaArvore = false;
      if (!pareceArvore) { bloco = "prosa"; return; }
      if (recuo === 0 && nome.replace(/\/$/, "") === path.basename(raiz)) return;
    }
    while (pilha.length && pilha[pilha.length - 1].recuo >= recuo) pilha.pop();
    const completo = [...pilha.map((p) => p.nome), nome].join("");
    // Pasta sem "/" no fim: a linha seguinte mais indentada, ou um diretório real, diz que é pasta.
    const proximoRecuo = linhas[i + 1] ? (limparGlifos(linhas[i + 1]).match(/^(\s*)\S/) || [,""])[1].length : -1;
    const ehPasta = nome.endsWith("/") || proximoRecuo > recuo || ehDir(completo);
    if (ehPasta && !nome.endsWith("/")) nome += "/";
    if (ehPasta) pilha.push({ recuo, nome });
    if (!/[<>{}*…]/.test(completo) && !existeExato(completo)) achar(n, `caminho da Estrutura não existe: ${completo}`);
    return;
  }
  for (const [, token] of linha.matchAll(/`([^`\n]+)`/g)) {
    if (ehCaminho(token) && !existeSufixo(token)) achar(n, `caminho citado não existe: ${token}`);
  }
});

// O limite mede tamanho, não quebras: uma linha longa conta como as linhas de
// 100 colunas que ela ocupa, para que parágrafo sem quebra não fure o teto.
const COLUNAS = 100;
const efetivas = linhas.reduce((n, l) => n + Math.max(1, Math.ceil([...l].length / COLUNAS)), 0);
if (efetivas > LIMITE) {
  const nota = efetivas > linhas.length ? ` (${linhas.length} quebras, contadas a ${COLUNAS} colunas)` : "";
  achar(0, `AGENTS.md: ${efetivas} linhas${nota} (limite: ${LIMITE}); corte antes de acrescentar`);
}

// CLAUDE.md aqui ou acima desliga a leitura nativa do AGENTS.md; a memória
// de usuário em ~/.claude/CLAUDE.md não conta.
const memoriaUsuario = path.join(homedir(), ".claude", "CLAUDE.md");
for (let dir = raiz; ; dir = path.dirname(dir)) {
  for (const nome of ["CLAUDE.md", path.join(".claude", "CLAUDE.md"), "CLAUDE.local.md"]) {
    const arquivo = path.join(dir, nome);
    if (arquivo === memoriaUsuario || !existsSync(arquivo)) continue;
    const conteudo = readFileSync(arquivo, "utf8").trim();
    if (dir === raiz && nome === "CLAUDE.md" && /^@(\.\/)?AGENTS\.md$/.test(conteudo)) continue;
    const onde = dir === raiz ? nome : arquivo;
    const fora = dir !== raiz ? " (fora do projeto: reporte, não apague)" : "";
    achar(0, `${onde} faz o Claude Code ignorar o AGENTS.md; apague-o ou deixe nele apenas @AGENTS.md${fora}. Com "Project instructions" em claude-md-and-agents-md nas suas settings de usuário, os dois carregam e este aviso não se aplica`);
  }
  if (path.dirname(dir) === dir) break;
}

for (const a of achados) console.log(a);
console.log(achados.length ? `resumo: ${achados.length} achado(s)` : "resumo: contrato ok");
process.exit(achados.length ? 1 : 0);
