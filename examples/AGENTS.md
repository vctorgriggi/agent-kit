# pedidos

Biblioteca Node sem dependências com o ciclo de vida e a aritmética de um
pedido. Embutida em serviços que não controlam o próprio lockfile.

Contrato de como o código é escrito aqui. Convenção decidida com o usuário
entra aqui em uma linha com o porquê. Até 150 linhas; seção sem conteúdo real
sai, exceto "Decisões em aberto".

## Como rodar

```bash
npm test
```

## Regra de ouro

**Nenhuma regra de domínio existe fora de `src/`: quem chama decide quando,
nunca se pode.** Condição de negócio replicada no chamador é a divergência que
esta biblioteca existe para eliminar; se falta um caso, ele entra aqui.

## Estrutura

```
src/
  estados.js   # tabela de transições; única fonte do ciclo de vida
  total.js     # aritmética de centavos e desconto
test/
```

## Nunca fazer

- Nunca usar float para dinheiro — 0.1 + 0.2 não fecha caixa.
- Nunca devolver estado inválido em vez de lançar — o chamador trata retorno
  como sucesso e persiste a inconsistência.
- Nunca adicionar dependência de runtime — os serviços que embutem a lib não
  controlam o lockfile.

## Convenções

- Módulos puros: `estados.js` e `total.js` não fazem I/O, não leem relógio e
  não imprimem (cada invariante fica testável sem infraestrutura).
- Dinheiro em centavos inteiros; "reais" é formatação da borda.
- Arredondamento uma vez, no fim do cálculo (por item, o erro acumula e não
  fecha com o extrato).
- Desconto em pontos-base inteiros, nunca percentual float.
- Toda transição nova entra primeiro na tabela de `estados.js`; o teste nomeia
  a transição no título, para a quebra aparecer no teste e não na revisão.

## Gotchas

- `transicionar` lança em `cancelado → *` por desenho: estado terminal não
  reabre. Reembolso é um campo do pedido, não um estado.

## Gaps conhecidos

- G1 — histórico de transições não existe — adiado até alguém precisar
  auditar; paliativo: o serviço que embute loga cada chamada a `transicionar`.

## Em andamento

- [ ] Reembolso parcial em `total.js` — teste prova que a soma dos reembolsos
  nunca ultrapassa o pago e que o arredondamento continua único.

## Decisões em aberto

Nenhuma pendente.
