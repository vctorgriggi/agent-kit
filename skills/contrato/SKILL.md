---
name: contrato
description: Cria ou migra o AGENTS.md de um projeto a partir do código, do CLAUDE.md ou AGENTS.md que já existir e do que o usuário responder — varredura, relatório, aval, escrita. Use quando o usuário pedir para iniciar, criar, migrar, refazer ou enxugar o contrato, o AGENTS.md ou o CLAUDE.md de um repositório. Nada é escrito antes do aval.
---

# contrato

Monta o `AGENTS.md` do projeto no formato do template. Vale PRINCIPIOS
"Evidência": intenção não se infere, padrão observado é descrição, gap vira
pergunta.

Arquivos desta skill: nos comandos abaixo, `<pasta da skill>` é a pasta deste
`SKILL.md`. No Claude Code ela vale `${CLAUDE_SKILL_DIR}`; no Codex, é o
caminho de onde esta skill foi carregada. O template é
`<pasta da skill>/assets/AGENTS.md` e o verificador é
`<pasta da skill>/scripts/checar-contrato.mjs`. O diretório de trabalho é o
projeto; não procure esses arquivos nele.

Uma rodada gera **um** contrato: o da raiz do diretório atual. Em monorepo,
pacote com regras próprias é outra rodada, com a sessão aberta na pasta do
pacote, e o contrato dele não repete o da raiz.

## 1. Varredura, antes de qualquer pergunta

Leia, anotando a evidência de cada coisa:

1. Manifest e lock: nome, scripts, workspaces, versões.
2. Árvore até três níveis, sem `node_modules`, `.git` e build. As áreas que
   aparecerem viram candidatas a seção.
3. Configs: lint, `tsconfig` paths, CI, `.env.example` (só os nomes).
4. Documentação existente: `CLAUDE.md`, `.claude/CLAUDE.md`, `CLAUDE.local.md`,
   `AGENTS.md`, README, `docs/`, SPEC, PLAN, docs de domínio, o que houver.
5. `git log --oneline -40`: vocabulário, ritmo, marcos nomeados.
6. Três a cinco arquivos por área: tratamento de erro, nomes, onde fica a
   validação, como as camadas conversam.
7. Ao ler doc antiga, confira no código cada item que migraria como
   proibição, gotcha ou comando: é assim que uma afirmação já desmentida
   entra no contrato novo. O resto fica marcado "não conferido no código".
   Comando de "Como rodar" é executado só se for teste, lint ou typecheck;
   `dev`, deploy e qualquer coisa que mude estado ficam "não executado".

Diretório vazio ou só com README: pule para o §2 com as três listas vazias e
faça as perguntas; o contrato nasce do que o usuário disser. "Como rodar" e
"Estrutura" ficam de fora até existirem.

## 2. Relatório, uma mensagem, três listas

- **Observado**: o que código e configs afirmam por si.
- **Inferido**: "parece X, porque Y". Convenção deduzida de padrão repetido.
- **Não determinável**: regra de ouro, o que é dívida deliberada e o que é
  acidente, proibições, o que está em andamento. Cada item vira uma pergunta
  objetiva; no máximo cinco, as que mudam o contrato.

Se já existe documentação de agente, acrescente o mapa da migração: o que
entra como está, o que vira uma linha, o que sai (cronologia, "antes era
assim", o que o código mostra sozinho) e o que o código contradiz. Linha
contradita pelo código não migra: vira pergunta. PLAN ou backlog vira a seção
"Em andamento", até dez linhas, ou issues; o resto do plano sai.

O mapa diz quantos itens foram conferidos no código e quantos não.

Feche com: "Com seu OK e as respostas, monto o arquivo." Sem resposta a uma
pergunta, o item entra como decisão em aberto, nunca como premissa.

Antes de entregar, passe o relatório pelo checador de citações via stdin, na
raiz do projeto, sem criar arquivo:

```bash
node "<pasta da skill>/scripts/checar-citacoes.mjs" . <<'EOF'
<o relatório inteiro>
EOF
```

Corrija cada citação acusada relendo o arquivo, e rode de novo até zerar.

## 3. Proposta e escrita

Com o OK do relatório, monte o arquivo inteiro e mostre-o. Escreva só com o
segundo OK, sobre o arquivo mostrado.

- Use o template; omita seção sem conteúdo real, exceto "Decisões em aberto".
  Placeholders entre `<…>` não sobrevivem. Respeite o limite do template.
  Idioma do repositório.
- Só o que o código não diz: porquê, proibição com motivo, fronteira entre
  pastas, gotcha caro, escolha entre alternativas válidas. Árvore completa,
  nomes e fluxo não entram.
- Padrão forte vira convenção; padrão misto vira decisão em aberto, "hoje
  coexistem X e Y".
- Gap que o usuário confirmou como deliberado entra em "Gaps conhecidos" com
  o paliativo. Gap não confirmado fica como pergunta; não corrija código.
- `CLAUDE.md`, `.claude/CLAUDE.md` ou `CLAUDE.local.md` dentro do repositório
  fazem o Claude Code ignorar o `AGENTS.md`: no mesmo diff, apague cada um ou
  reduza o `CLAUDE.md` da raiz a `@AGENTS.md`. O `.local` é pessoal e fora do
  git; pergunte antes de apagar. Arquivo desses **fora** do repositório
  (num diretório acima): só reporte, não toque.
- SPEC, PLAN e docs de domínio migrados: proponha a remoção e diga o que foi
  para onde; o git guarda a íntegra.
- Depois de escrever, rode o verificador na raiz do projeto e conserte o que
  acusar dentro do repositório.
- Feche com três linhas: o que entrou, o que saiu, o que ficou em aberto.

## Nunca

- Escrever antes do segundo OK, ou escrever um `AGENTS.md` porque a skill foi
  carregada sem o usuário pedir.
- Inventar regra de ouro, proibição, gap ou fase. Sem fonte, é pergunta.
- Corrigir código durante a documentação.
- Manter cronologia ou afirmação que o código desmente.
- Tocar em arquivo fora do repositório.
