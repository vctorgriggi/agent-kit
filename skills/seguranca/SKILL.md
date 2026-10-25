---
name: seguranca
description: Caça o que a aplicação sofre de fora — rota sem autorização, IDOR, injeção, SSRF, abuso do que ela faz de valor (pagamento, IA, envio) — mapeando a superfície de ataque e seguindo o dado não confiável até o estrago. Use quando o usuário pedir revisão de segurança, auditoria de autorização ou de superfície de ataque (também escrito "segurança"). Mede por exposição, nunca certifica.
---

# seguranca

Vale PRINCIPIOS "Ao revisar". Aqui a ordem é por **exposição** (quem alcança),
e a consequência desempata dentro do mesmo nível.

Arquivos desta skill: nos comandos abaixo, `<pasta da skill>` é a pasta deste
`SKILL.md`. No Claude Code ela vale `${CLAUDE_SKILL_DIR}`; no Codex, é o
caminho de onde esta skill foi carregada. O checador de
citações é `<pasta da skill>/scripts/checar-citacoes.mjs`.

O pedido do usuário define o foco. Sem pedido específico, o foco é a aplicação
inteira, ponto de entrada por ponto de entrada.

A skill `revisar` caça o que custa caro para quem mantém; esta caça o que um
atacante faz com a aplicação. O método muda: não se varre o código atrás de um
padrão feio, mapeia-se por onde o dado de fora entra e persegue-se cada um até
onde faz estrago. O achado mais caro quase nunca é um trecho suspeito, é a
**ausência** de uma checagem, e ausência nenhum grep pega.

O que isto não é: pentest (ninguém executou ataque; é leitura de código),
nem substituto de `npm audit`, Dependabot e scanner de segredo. Não certifica:
todo relatório, inclusive o vazio, fecha com o que não foi coberto, e "não
achei nada" nunca vira "está seguro".

## 1. Contrato e método

Leia o `AGENTS.md`. Regra de segurança declarada ali ("toda entrada passa por
`validar()`", "todo endpoint autentica antes do handler") é a lâmina mais
afiada desta skill: nenhum SAST genérico sabe a regra que este projeto
escolheu. Sem contrato, rode com as classes do §2 e diga que rodou sem ele.

**Mapeie a superfície.** Liste os pontos de entrada: rota HTTP, webhook,
handler de fila, upload, resolver GraphQL, deep link, argumento de CLI exposta.
Ache-os pela convenção do framework (roteador, decorator, registro). Para cada
um, três perguntas:

1. **Quem alcança?** Anônimo, qualquer logado, ou só um papel. É a exposição de
   tudo que vem depois e o eixo pelo qual o relatório ordena.
2. **O que faz sem provar identidade nem permissão?** Rota que muda estado ou
   lê dado alheio sem checar autorização é o achado mais caro e o mais fácil de
   passar batido: a falha é uma linha que **não** está lá.
3. **O que faz de valor?** Mover dinheiro, chamar modelo pago, enviar e-mail ou
   SMS, gerar recurso caro. Onde há valor há abuso.

**Siga o dado não confiável até o sink.** Para cada valor que entrou
(`req.params`, `req.body`, query, header, payload de fila), persiga pelas
chamadas até onde ele é **usado**. O achado nasce quando chega cru a um sink
sem validação ou escape no caminho. A pergunta em cada parada: de onde veio
este valor, e quem o saneou até aqui?

## 2. Classes, da mais cara para a mais rara

**Autenticação e autorização**, o coração da skill:
- rota que muda estado ou expõe dado sem exigir login; autorização só na UI;
- **IDOR**: `id` do recurso vem do request e ninguém confere o dono;
- papel ou `isAdmin` que o próprio request afirma; **mass assignment** do
  body inteiro no modelo (`role`, `saldo`);
- sessão e token que não expiram, não invalidam no logout, segredo fraco ou
  versionado, algoritmo `none` aceito.

**Injeção**: SQL/NoSQL concatenado; shell com pedaço de input; path traversal;
SSTI e XSS sem escape; `eval`, `Function(str)`, `pickle.loads`, YAML sem
safe-load sobre bytes externos.

**A aplicação como cliente**: **SSRF** (URL do usuário buscada pelo servidor,
alcançando rede interna e metadata da cloud); open redirect; upload que confia
no `Content-Type` ou extensão do cliente.

**Abuso da lógica de negócio**, que só se acha lendo o que a aplicação faz:
- preço, valor ou quantidade vindos do cliente e aceitos; falta de
  idempotência que deixa cobrar ou estornar duas vezes; webhook de gateway sem
  verificar assinatura; cupom que empilha; quantidade negativa que credita;
- **IA**: prompt injection (input ou conteúdo buscado virando instrução); custo
  sem teto de tokens, taxa ou gasto; agir sobre saída do modelo sem validar;
  segredo ou PII de outro usuário no contexto;
- operação cara e gratuita para quem chama: envio em massa, geração,
  processamento pesado sem limite por usuário.

**Exposição e falta de limite**: stack trace ou caminho interno na resposta de
erro; CORS `*` com credencial; cookie sem `HttpOnly`/`Secure`; debug em
produção; mutação sem CSRF; sem rate limit em login, reset de senha e envio
de código.

**Segredo versionado**: chave, token ou connection string no código ou em
config commitada. Apagar a linha **não** tira do histórico.

A lista não é exaustiva. A pergunta que vale para qualquer achado, com nome ou
sem: **quem alcança, e o que consegue?**

## 3. Verifique antes de acusar

- **Confirme a alcançabilidade.** Siga o caminho de volta: o ponto de entrada
  é mesmo exposto e o dado chega mesmo cru? "Rota sem auth" atrás de middleware
  global é falso positivo, e falso positivo aqui gasta a confiança no resto.
- **Rebaixe o que só o interno alcança**, dizendo isso.
- **Segredo de verdade, não placeholder.** `sk-test-…`, `changeme`, fixture e
  README são ruído; `git log -S` no valor ajuda.
- **Gap conhecido não é achado novo.** Confira se o paliativo ainda descreve o
  código e reporte a divergência, não a dívida.

## 4. Relatório

Anônimo primeiro, logado depois, interno por último; dentro do nível, pela
consequência. Com mais de cinco achados, as três primeiras linhas vêm sob
**Decida agora**, como em PRINCIPIOS. Cada linha diz quem alcança e o que
consegue, não só a classe:

```markdown
| O quê | Onde | Quem alcança → o que consegue | Veredito |
|---|---|---|---|
| `nome` interpolado na query | `src/borda/busca.ts:14` | anônimo → injeção SQL | *Corrigir.* Parametrizar. |
| stack trace no 500 | `src/borda/erros.ts:19` | anônimo que provocar erro → vê caminho interno | *Registrar.* Gap conhecido se ficar. |
| `DELETE /admin/user` sem exigir papel | `src/borda/rotas.ts:88` | qualquer logado → apaga conta alheia | *Corrigir.* Checagem só no front. |
| IDOR: `pedidoId` do request sem checar dono | `src/api/pedidos.ts:52` | qualquer logado → lê pedido alheio | *Corrigir.* Falta o dono na query. |
| `valor` da cobrança vem do body | `src/api/checkout.ts:30` | comprador → paga o que quiser | *Corrigir.* Servidor calcula o preço. |
| input do usuário concatenado no prompt | `src/api/chat.ts:19` | qualquer usuário → prompt injection, custo sem teto | *Corrigir.* Separar instrução de dado; limitar tokens. |
| token de API no código | `src/borda/http.ts:8` | qualquer clone do repositório → usa a chave | *Rotacionar.* |
```

Vereditos: **corrigir**, **rotacionar** (revogar e trocar na origem vem antes
de qualquer edição), **registrar** (vira gap no `AGENTS.md`), **manter**
(sem exposição real), **confirmar** (a alcançabilidade não fechou; a pergunta
é do usuário).

Feche **sempre** com o que não foi coberto: dependências, infraestrutura,
lógica que exige contexto, o que só pentest vê. Confirme a lista antes de
editar.

Antes de entregar, passe o relatório pelo checador de citações via stdin, na
raiz do projeto, sem criar arquivo:

```bash
node "<pasta da skill>/scripts/checar-citacoes.mjs" . <<'EOF'
<o relatório inteiro>
EOF
```

Corrija cada citação acusada relendo o arquivo, e rode de novo até zerar.
Host, porta e versão não são citação e não serão acusados.

## 5. Aplique

Só o aprovado. Checagem de autorização nova recusa request que antes passava:
se não houver teste cobrindo o caminho, escreva antes o teste que prova a
brecha (usuário A alcançando o recurso de B); ele falha antes e passa depois.
Rotacionar segredo é ação fora do repositório: diga o passo e deixe a
revogação com o usuário.

## Nunca

- Declarar o repositório seguro, aprovado ou "sem vulnerabilidades".
- Chamar de crítico sem confirmar que a entrada é alcançável e o dado chega cru.
- Tratar segredo versionado como resolvido porque a linha foi apagada.
- Acusar sem dizer quem alcança e o que consegue.
