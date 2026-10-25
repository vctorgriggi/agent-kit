---
name: revisar
description: Revisão de qualidade do código contra o contrato do projeto (AGENTS.md) — regra declarada violada, gambiarra, teste que não prova, decisão duplicada, código morto, comentário que repete o código — e auditoria do contrato contra o código ao fechar. Use quando o usuário pedir revisão de código, auditoria de qualidade ou conferência do AGENTS.md. Não é para edição pontual. Segurança (autorização, injeção, abuso) tem skill própria, seguranca.
---

# revisar

Vale PRINCIPIOS "Ao revisar": reporte antes de aplicar, consequência em cada
achado, ordem por consequência, na dúvida o código fica.

Arquivos desta skill: nos comandos abaixo, `<pasta da skill>` é a pasta deste
`SKILL.md`. No Claude Code ela vale `${CLAUDE_SKILL_DIR}`; no Codex, é o
caminho de onde esta skill foi carregada. O checador de
citações é `<pasta da skill>/scripts/checar-citacoes.mjs`.

O pedido do usuário define o foco. Sem pedido específico, o foco é o panorama
do que o git indica como quente. Pedido só de auditar o contrato: pule para o
§5 em modo relatório.

## 1. Contrato e mecânica

1. Leia o `AGENTS.md` da raiz e, em monorepo, o do pacote em foco. Os títulos
   podem estar em outro idioma; case pelo papel da seção (regra de ouro,
   proibições, estrutura, convenções, gaps). Sem contrato, diga isso em uma
   linha e revise só o que não depende dele.
2. Rode o que o projeto já tem, no escopo do foco: lint, typecheck, testes. A
   mecânica é do projeto; não a reimplemente nem repita os achados dela.
   Ferramenta que o projeto já declara (script ou config) e não está na
   máquina, instalável com um comando (`brew`, `npm`, `pip`): proponha
   instalar antes de revisar. Sem aval, diga o que não rodou e o que o CI
   vai pegar no seu lugar. Projeto sem lint não ganha lint por sua conta.
3. Sem foco, amostre 3 a 5 arquivos por área entre os mais tocados:
   `git log --format= --name-only -80 | grep . | sort | uniq -c | sort -rn | head -20`.
   Código que muda muito é onde a revisão rende.

## 2. As seis perguntas

Para cada arquivo amostrado, só o que lint não vê. Cada pergunta tem o que
procurar e a prova exigida antes de acusar.

**Viola o contrato?**
Procure: regra de ouro desmentida; proibição ignorada; import cruzando a
fronteira declarada, direto ou em cadeia; convenção declarada que o código faz
ao contrário.
Prove: cite o trecho do contrato em cada achado. Código contradizendo o
contrato de forma consistente e deliberada: a hipótese de que o documento
envelheceu vale tanto quanto a de violação. Nomeie as duas e devolva a escolha.

**Contorna em vez de resolver?**
Procure: `setTimeout` esperando o DOM; retry mascarando race; `catch` que
devolve default; `|| []` e `?? {}` onde ausência era bug; número ajustado até
funcionar; `as any` e `eslint-disable` sem motivo; flag que nunca desliga;
`fooNew` convivendo com `foo`; URL de ambiente ou caminho de máquina no código.
Prove: diga **o que** ele contorna; `git log -S` no trecho conta se foi pressa
ou decisão. Sem saber o que contorna, não acuse. Dívida com motivo e condição
de saída escritos: reavalie se venceu, não remova por princípio.

**O teste prova algo?**
Procure: asserção que recai sobre o mock; `toBeTruthy` onde cabia o valor
exato; nome que promete mais do que a asserção prova; dependência de ordem ou
estado compartilhado; espia método privado; promessa do contrato sem teste que
a nomeie; `fix` no git sem teste de regressão.
Prove: pergunte qual regressão este teste detecta. Rode a suíte; rode sozinho
o que suspeita de ordem. Mock de rede, relógio e aleatoriedade é legítimo; o
achado é mockar o que está sendo testado.

**A mesma decisão em dois lugares?**
Procure: validação repetida com palavras diferentes; regra de negócio na borda
e no core; tipo declarado duas vezes; literal solto duplicando constante
nomeada.
Prove: se a regra mudar, os dois mudam juntos? Não: é semelhança, deixe
separado. Abstração errada custa mais que duplicação. Confira todas as
ocorrências antes de julgar; teste pode repetir valor de propósito.

**Está morto?**
Procure: export sem consumidor; símbolo usado só no próprio arquivo (o veredito
é desexportar, não apagar); branch atrás de `if (false)` ou depois de `return`;
duplicata versionada em que só uma é chamada.
Prove: cinco buscas, todas: `git grep -nw NOME`; dentro de string (`'NOME'`,
`"NOME"`); import dinâmico, `require(` montado e `export *`; fora do código
(config, template, migration, CI); `git log -S NOME`. API pública do manifest,
entry point de framework (`page`, `route`, `middleware`), reflexão e símbolo
usado só em teste são vivos até o usuário confirmar.

**O comentário repete o código?**
Procure: `// incrementa o contador` sobre `count++`.
Prove: apagar muda o que alguém faz? Não: candidato. Porquê, workaround,
versão, issue, trade-off, aviso de ordem e doc de API pública ficam. Diretiva
disfarçada (`eslint-disable`, `@ts-expect-error`, pragma) não é comentário.
`git blame -L` dá a idade; não decide, informa.

Estrutura e idioma do framework entram na primeira pergunta quando o contrato
declara a árvore, e só viram achado contra documentação oficial da versão que
o manifest declara, consultada nesta sessão e marcada na linha. Sem a página,
diga que essa camada não rodou. Repositório inconsistente sem declaração:
"coexistem X e Y", não "Y está errado".

## 3. Relatório

Uma mensagem, ordenada por consequência:

```markdown
| O quê | Onde | Consequência | Veredito |
|---|---|---|---|
| `catch { return [] }` | `src/api.js:41` | falha de rede vira lista vazia; o chamador não distingue | *Corrigir.* |
| `dominio/` importa `borda/db` | `src/dominio/frete.js:22` | contrato › Estrutura; cálculo intestável sem infra | *Corrigir.* |
| `calcularAntigo` | `src/frete.js:40` | 0 refs em código, string, config e CI; entrou há 8 meses | *Remover.* |
| `handlerV2` | `src/api.js:60` | 0 refs, mas `handler` ainda é chamado | *Confirmar.* Migração pela metade? |
| `setTimeout(300)` | `src/ui.js:88` | espera o DOM montar; frágil | *Registrar* como gap. |
| convenção de erro | 5 arquivos | o código faz o oposto em toda a borda | *Decidir.* O contrato envelheceu? |
```

Vereditos: **corrigir**, **remover**, **desexportar**, **registrar** (vira gap
ou convenção no `AGENTS.md`), **manter** (listado para constar), **confirmar**
(a evidência não fechou e a pergunta é do usuário), **decidir** (contrato e
código discordam de forma consistente).

Feche com uma frase de veredito e o que não foi olhado. Sem achado: uma linha
e pare. Confirme a lista antes de editar.

Antes de entregar, passe o relatório pelo checador de citações via stdin, na
raiz do projeto, sem criar arquivo:

```bash
node "<pasta da skill>/scripts/checar-citacoes.mjs" . <<'EOF'
<o relatório inteiro>
EOF
```

Corrija cada citação acusada relendo o arquivo, e rode de novo até zerar.

## 4. Aplique

Só o aprovado. Correção que muda comportamento (catch que passa a propagar,
checagem nova) ganha o teste antes: ele falha sem a correção e passa com ela.
Remoção de morto: refaça a busca a cada nível da cadeia liberada, suíte
completa e build depois. Typecheck, lint e testes ao fim; conserte o que
quebrou.

## 5. Audite o contrato

Ao fechar, confira o `AGENTS.md` contra o código e contra o que mudou:

- convenção que o usuário decidiu no caminho entra em uma linha com o porquê;
- gap sanado sai; gap novo que o usuário confirmou como deliberado entra com
  paliativo;
- decisão resolvida sai e o produto dela entra no lugar;
- linha que o código desmente sai ou é corrigida, nunca mantida "por via das
  dúvidas";
- caminho citado que não existe mais é corrigido;
- tarefa de "Em andamento" concluída sai.

Proponha como diff mínimo e escreva só com aval. Não altere o contrato para
esconder uma violação do código.

## Nunca

- Corrigir e reportar na mesma passada.
- Acusar sem dizer o que muda ao corrigir, ou sem citar o contrato quando a
  acusação é de contrato.
- Remover sem as cinco buscas, ou apagar teste para que o símbolo pareça morto.
- Enfraquecer asserção para o teste passar.
- Reescrever comentário: esta skill remove ou mantém.
- Unificar por semelhança de texto sem o teste do "muda junto".
- Propor reorganização que o projeto não pediu porque "ficaria mais limpo".
