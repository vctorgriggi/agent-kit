#!/usr/bin/env node
// checar-citacoes: confere as citações `arquivo:linha` de um relatório
// contra o repositório. Toda citação precisa apontar para um arquivo que
// existe e para uma linha que ele tem; "existe, mas é outra linha" é o erro
// que mais escapa a quem lê. Aceita `arquivo:início-fim` e `arquivo:linha:col`.
//
// O que conta como citação, dentro ou fora de crase: caminho com "/" e
// extensão, ou nome solto com extensão de código conhecida. Dentro de crase,
// espaços e acentos valem. Host:porta (127.0.0.1:8080, cache.local:6379,
// example.com:443) e versão (v18.17.0:3) não contam. Falso positivo aqui é
// pior que falso negativo, porque quem lê o relatório vai "corrigir" o que
// for acusado.
//
// Zero dependências.
// Uso: node checar-citacoes.mjs [raiz] [relatorio.md]   (sem relatório, lê stdin)
//      node checar-citacoes.mjs . <<'EOF' … EOF
// Exit: 0 sem citação quebrada; 1 com; 2 erro de uso.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log("uso: node checar-citacoes.mjs [raiz] [relatorio.md]  (sem relatório, lê stdin)");
  process.exit(0);
}
const ehArquivo = (p) => { try { return statSync(p).isFile(); } catch { return false; } };
const ehDiretorio = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };

// Argumentos: raiz e relatório em qualquer ordem; só o relatório também vale.
let raiz = ".", relatorioPath;
for (const a of args) {
  if (ehDiretorio(a)) raiz = a;
  else if (ehArquivo(a)) relatorioPath = a;
  else { console.error(`erro: ${a} não é diretório nem arquivo`); process.exit(2); }
}
raiz = path.resolve(raiz);
if (!relatorioPath && process.stdin.isTTY) {
  console.error("erro: passe o relatório como arquivo ou pelo stdin");
  process.exit(2);
}
const relatorio = relatorioPath ? readFileSync(relatorioPath, "utf8") : readFileSync(0, "utf8");

const EXTENSAO = "\\.[A-Za-z][A-Za-z0-9]{0,5}";
// Sem "/", só extensão de código conhecida conta: separa `api.ts:145` de
// `cache.local:6379` e `example.com:443`.
const EXTENSAO_CODIGO = "\\.(?:[cm]?[jt]sx?|py|rb|go|rs|swift|kt|java|php|md|mdx|ya?ml|json|toml|sh|zsh|css|scss|html|sql|c|h|cpp|mm?|plist|xml|txt|vue|svelte|ex|exs|cs|dart)";
const POS = "(\\d+)(?:-(\\d+))?(?::\\d+)?"; // linha, intervalo opcional, coluna opcional
// Dentro de crase: tudo até o último ":" é o caminho, se tiver "/" ou
// extensão de código.
const EM_CRASE = new RegExp("`((?:[^`\\n]*/[^`\\n]*?" + EXTENSAO + ")|(?:[^`\\n/]*?" + EXTENSAO_CODIGO + ")):" + POS + "`", "gu");
// Fora de crase: caminho com "/" e qualquer extensão, ou nome solto com extensão de código.
const SEG = "[\\p{L}\\p{N}_.@\\-]+";
const SOLTA = new RegExp("(?<![\\p{L}\\p{N}_.:/\\-`])((?:(?:" + SEG + "/)+" + SEG + EXTENSAO + ")|(?:" + SEG + EXTENSAO_CODIGO + ")):" + POS + "(?![\\p{L}\\p{N}_`])", "gu");

const linhasDe = new Map();
const contarLinhas = (abs) => {
  if (!linhasDe.has(abs)) linhasDe.set(abs, readFileSync(abs, "utf8").replace(/\r?\n$/, "").split(/\r?\n/).length);
  return linhasDe.get(abs);
};

// Nome solto (sem "/") casa qualquer arquivo com esse nome fora das pastas ignoradas.
const IGNORADOS = new Set([".git", "node_modules", "dist", "build", "out", ".next", "coverage", "vendor", "target", ".venv", "venv", "__pycache__"]);
let indice;
const porNome = (nome) => {
  if (!indice) {
    indice = new Map();
    (function andar(dir) {
      let entradas;
      try { entradas = readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of entradas) {
        if (IGNORADOS.has(e.name) || e.isSymbolicLink()) continue;
        const abs = path.join(dir, e.name);
        if (e.isDirectory()) andar(abs);
        else { if (!indice.has(e.name)) indice.set(e.name, []); indice.get(e.name).push(abs); }
      }
    })(raiz);
  }
  return indice.get(nome) ?? [];
};

// Caminho parcial (`api/webhook/route.ts`) ou nome solto casa o arquivo
// do repositório que termina com ele; único usa, mais de um é ambíguo.
const resolver = (arquivo) => {
  if (path.isAbsolute(arquivo)) return ehArquivo(arquivo) ? arquivo : null;
  const abs = path.join(raiz, arquivo);
  if (ehArquivo(abs)) return abs;
  const c = porNome(path.basename(arquivo)).filter((p) => p.endsWith(path.sep + arquivo.split("/").join(path.sep)));
  return c.length === 1 ? c[0] : c.length > 1 ? c.length : null;
};

const achados = [];
const vistas = new Set();
const conferir = (arquivo, ini, fim) => {
  const chave = `${arquivo}:${ini}${fim ? `-${fim}` : ""}`;
  if (vistas.has(chave)) return;
  vistas.add(chave);
  const r = resolver(arquivo);
  if (r === null) { achados.push(`${chave}: arquivo não existe`); return; }
  if (typeof r === "number") { achados.push(`${chave}: ${r} arquivos com esse nome; cite o caminho`); return; }
  const total = contarLinhas(r);
  const a = Number(ini), b = fim ? Number(fim) : a;
  if (a < 1) achados.push(`${chave}: linha ${a} não existe`);
  else if (b > total || b < a) achados.push(`${chave}: o arquivo tem ${total} linha(s)`);
};
for (const m of relatorio.matchAll(EM_CRASE)) conferir(m[1], m[2], m[3]);
// Fora de crase, caminho absoluto pode ter espaço ("/Users/x/Meus Projetos"): aceita
// o que existir no disco e apaga do texto, para a passada seguinte não
// acusar a cauda depois do espaço como caminho relativo.
let solto = relatorio.replace(/`[^`\n]*`/g, (s) => " ".repeat(s.length));
const ABSOLUTA = new RegExp("(?<![\\p{L}\\p{N}_.\\-/])(/[^`\\n:]*?" + EXTENSAO + "):" + POS + "(?![\\p{L}\\p{N}_])", "gu");
for (const m of solto.matchAll(ABSOLUTA)) {
  if (!ehArquivo(m[1])) continue;
  conferir(m[1], m[2], m[3]);
  solto = solto.slice(0, m.index) + " ".repeat(m[0].length) + solto.slice(m.index + m[0].length);
}
for (const m of solto.matchAll(SOLTA)) conferir(m[1], m[2], m[3]);

for (const a of achados) console.log(a);
if (!vistas.size) console.log("resumo: nenhuma citação arquivo:linha encontrada no relatório");
else console.log(achados.length ? `resumo: ${achados.length} citação(ões) quebrada(s) de ${vistas.size}` : `resumo: ${vistas.size} citação(ões) ok`);
process.exit(achados.length ? 1 : 0);
