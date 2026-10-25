# <Projeto>

<O que é e para quem, em até três linhas. Sem histórico.>

Contrato de como o código é escrito aqui. Convenção decidida com o usuário
entra aqui em uma linha com o porquê. Até 150 linhas; seção sem conteúdo real
sai, exceto "Decisões em aberto". Os títulos podem estar no idioma do
repositório.

## Como rodar

```bash
<dev>
<test>
<lint e typecheck>
```

## Regra de ouro

**<A fronteira cuja violação é a mais cara de desfazer, em uma frase.>**
<Uma ou duas linhas: o que atravessa, o que nunca atravessa.>

## Estrutura

```
src/
  dominio/   # regra pura; nunca importa de borda/
  borda/     # HTTP, banco, fila
test/
```

<Só as pastas que têm fronteira ou papel que o nome não diz; a árvore completa
o código mostra. O que cada pasta nunca importa vai no comentário.>

## Nunca fazer

- Nunca <ação concreta> — <por quê, ou a evidência de que deu errado>.

<Uma proibição relevante basta.>

## Convenções

<Só escolha entre alternativas válidas ou desvio do padrão da stack. "Nomes
idiomáticos" e "escreva testes" não entram: qualquer sessão faz isso sozinha.>

- Erros: <o padrão adotado e a fronteira que um erro nunca cruza>.
- Testes: <o que é unitário e o que toca borda real; o que define "pronto">.
- Env e segredos: <onde cada segredo pode e não pode viver>.
- <Escolha de ecossistema> — (fonte: docs oficiais <stack> <versão>, <mês/ano>).

## Gotchas

<O que custou caro descobrir e o código não mostra. Uma linha cada.>

- <sintoma> → <causa, e o que fazer>.

## Gaps conhecidos

<Só dívida que o usuário confirmou como deliberada. A entrada sai quando o
código a sanar.>

- G1 — <o que falta> — <por que foi aceito>; paliativo: <onde vive>.

## Em andamento

<Opcional, até dez linhas: o que está sendo construído agora e em que ordem.
Backlog maior mora em issues. Tarefa concluída sai; o que ela construiu passa
a ser descrito no presente, nas seções acima.>

- [ ] <tarefa> — <o que prova que terminou>.

## Decisões em aberto

- [ ] **<decisão>** — <contexto e opções>.

<Resolvida, a linha sai e o produto entra em Convenções, Nunca fazer ou Gaps.
Sem pendência: "Nenhuma pendente".>
