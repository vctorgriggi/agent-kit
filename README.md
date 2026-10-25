# agent-kit

Regras e skills para agentes de código, no Claude Code e no Codex, contra os
erros que mais custam: o agente que inventa a intenção por trás de uma
escolha, diz que rodou o teste sem ter rodado, documenta o que o código já
diz, cita a linha errada e corrige o que ninguém pediu.

São três peças:

- **Princípios**, uma página que o agente carrega em toda sessão.
- **Contrato**, um `AGENTS.md` por projeto com só o que o código não diz, em
  até 150 linhas.
- **Três skills**: `contrato` cria esse arquivo, `revisar` revisa o código
  contra ele, `seguranca` caça o que um atacante alcança.

## Antes de instalar

- **Vale em todos os seus repositórios.** Os princípios entram em toda sessão
  do agente na máquina, não só nos projetos que têm `AGENTS.md`.
- **É em pt-BR.** Princípios, skills e relatórios são em português, e o
  agente tende a responder em português. Se seus projetos e sua equipe
  trabalham em inglês, considere isso.
- **macOS e Linux.** No Windows, só pelo WSL, e o agente também precisa
  rodar dentro do WSL para ver o que foi instalado.
- **Requisitos:** bash, git, Node (os scripts usam só a biblioteca padrão;
  testado no Node 24), Claude Code 2.1.277 ou superior e/ou Codex.

## Instalação

```bash
git clone https://github.com/vctorgriggi/agent-kit.git
cd agent-kit
./install.sh --check   # mostra o que vai instalar, sem alterar nada
./install.sh           # instala nos dois agentes
```

Para um agente só: `./install.sh --agente claude` ou `--agente codex`. Para
atualizar: `git pull && ./install.sh`. Para desfazer: `./install.sh --remove`.
Abra uma sessão nova depois de instalar.

| o quê | papel | vai para |
| --- | --- | --- |
| `PRINCIPIOS.md` | evidência, escopo, código, conversa, revisão, documentação | Claude Code: cópia em `~/.claude/rules/agent-kit.md` · Codex: link em `~/.codex/AGENTS.md` |
| `skills/contrato/` | cria ou migra o `AGENTS.md` de um projeto, com aval | link em `~/.claude/skills/` e em `~/.agents/skills/` |
| `skills/revisar/` | revisão contra o contrato; ao fechar, audita o contrato | idem |
| `skills/seguranca/` | superfície de ataque e caminho do dado não confiável | idem |

O instalador nunca sobrescreve arquivo ou link que não criou: acusa o
conflito, continua com o resto e sai com 1. O `--remove` desfaz só o que é
dele.

## Uso

Dentro de um projeto, numa sessão do agente:

| quando | Claude Code | Codex | o que faz |
| --- | --- | --- | --- |
| primeira vez no projeto, ou para migrar um `CLAUDE.md` | `/contrato` | `$contrato` | varre o repositório, propõe o `AGENTS.md` e escreve com seu OK |
| ao terminar uma feature ou antes de um PR | `/revisar` | `$revisar` | revisa o código contra o contrato e propõe a atualização dele |
| mudança que toca entrada de dados, autenticação ou dinheiro | `/seguranca` | `$seguranca` | mapeia quem alcança o quê e segue o dado até onde faz estrago |

Pedir em linguagem natural também dispara a skill certa. No trabalho normal
não se invoca nada: princípios e contrato já estão carregados. As duas skills
de revisão só reportam; nada é editado antes do seu OK, item por item.

## Adotar num projeto

1. **Com a skill.** Abra uma sessão na raiz do projeto e peça `/contrato`. Ela
   varre o código e a documentação que já existir, mostra o que observou, o
   que inferiu e até cinco perguntas sobre o que o código não diz, e escreve o
   `AGENTS.md` só depois do seu OK. Se houver um `CLAUDE.md`, ela o apaga ou o
   reduz a `@AGENTS.md` no mesmo diff.
2. **À mão.** Copie `skills/contrato/assets/AGENTS.md`, preencha só o que o
   código não diz e rode `node <kit>/scripts/checar-contrato.mjs .`. O
   [exemplo](examples/AGENTS.md) mostra o template preenchido para uma
   biblioteca pequena.
3. **No CI, opcional.** Para nenhum PR deixar o contrato citando arquivo que
   não existe, copie `scripts/checar-contrato.mjs` para o projeto e adicione
   um passo `node tools/checar-contrato.mjs .`. A cópia não acompanha o kit:
   `node tools/checar-contrato.mjs --version` diz qual versão ela é.

## O que ler

1. [PRINCIPIOS.md](PRINCIPIOS.md), inteiro: é o que muda o comportamento do
   agente, e cabe numa tela.
2. [O exemplo de contrato](examples/AGENTS.md), para ver o formato pronto.
3. As skills, [contrato](skills/contrato/SKILL.md),
   [revisar](skills/revisar/SKILL.md) e [seguranca](skills/seguranca/SKILL.md),
   como referência do que acontece quando você invoca cada uma.

## Um contrato, dois agentes

O contrato é só o `AGENTS.md` da raiz. O Codex lê esse arquivo por padrão, e
o Claude Code também, quando não há `CLAUDE.md` no diretório nem acima.

Um `CLAUDE.md`, `.claude/CLAUDE.md` ou `CLAUDE.local.md` no diretório ou em
qualquer pasta acima faz o Claude Code ler **só** eles e ignorar o
`AGENTS.md`. A memória de usuário em `~/.claude/CLAUDE.md` não conta. Há três
saídas:

- apagar o arquivo;
- deixar no `CLAUDE.md` da raiz apenas a linha `@AGENTS.md`;
- se for um `CLAUDE.local.md` seu, pôr "Project instructions" em
  `claude-md-and-agents-md` nas suas settings de usuário, para os dois
  carregarem.

O `checar-contrato.mjs` aponta qual arquivo está atrapalhando.

Em monorepo, um pacote com regras próprias pode ter seu `AGENTS.md`, gerado
por `/contrato` numa sessão aberta na pasta do pacote. O Codex concatena raiz
e pacote; o Claude Code carrega o do pacote quando abre um arquivo dele, se o
pacote não tiver `CLAUDE.md` próprio. O verificador confere só o da raiz.

O Claude Code lê `AGENTS.md` a partir da versão 2.1.277; em sessões no
Bedrock ou com telemetria desligada, a partir da 2.1.281. Antes disso, use um
`CLAUDE.md` com `@AGENTS.md`. Fontes, consultadas em outubro de 2026:
[memória do Claude Code](https://code.claude.com/docs/en/memory#agents-md) e
[AGENTS.md no Codex](https://learn.chatgpt.com/docs/agent-configuration/agents-md).

## Casos que o instalador não resolve

- **Você já tem um `~/.codex/AGENTS.md`.** O Codex não tem import, então o
  instalador não mexe nele; cole o conteúdo de `PRINCIPIOS.md` no seu arquivo
  e repita quando ele mudar.
- **Existe `~/.codex/AGENTS.override.md`.** O Codex lê só ele, e o instalador
  avisa.
- **Moveu ou renomeou a pasta do kit.** Rode `./install.sh` de novo; ele
  reconhece os links que apontam para o lugar antigo e os refaz.
- **Sessões [Cowork](https://claude.com/product/cowork)** não leem
  `~/.claude/skills/` nem links para fora do diretório de trabalho. Lá valem
  os princípios, por isso eles são instalados como cópia e não como link; as
  skills não aparecem.

## Por que tão pouco

Cada linha que o agente lê em toda sessão custa atenção, e documentação que
descreve o que o código já diz envelhece na primeira mudança. Por isso o kit
não tem SPEC, PLAN, roadmap nem verificador de estilo: lint, typecheck e
testes do projeto fazem a parte mecânica. Os dois scripts conferem só o que
um agente mais erra ao relatar, caminho e número de linha.

## Contribuir

Issues e PRs são bem-vindos, em português ou inglês. Os scripts moram em
`scripts/`, e cada skill carrega uma cópia dos que usa, para funcionar mesmo
quando copiada sozinha. Depois de mudar um script, rode
`scripts/sincronizar.sh`; o CI falha se alguma cópia divergir. Critério para
qualquer linha nova nos princípios ou nas skills: se ela sumir, o agente age
diferente? Se não, ela não entra.

## Licença

[MIT](LICENSE).
