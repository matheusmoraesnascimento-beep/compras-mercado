import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { compras } = JSON.parse(
  readFileSync(new URL('../data/compras.json', import.meta.url), 'utf8'),
);

const achar = (numero, nome) =>
  compras.find((c) => c.numero === numero).itens.find((i) => i.nome === nome);

test('existem as compras 1, 2 e 3', () => {
  assert.deepEqual(compras.map((c) => c.numero), [1, 2, 3]);
});

test('compra 3 (Guanabara 27/10/2026) soma o total do pedido', () => {
  const { itens } = compras.find((c) => c.numero === 3);
  const total = itens.reduce((soma, i) => soma + i.total, 0);
  assert.equal(itens.length, 70);
  assert.equal(Number(total.toFixed(2)), 997.52);
});

test('todo item tem nome, quantidade, total e unidade válidos', () => {
  for (const compra of compras) {
    for (const item of compra.itens) {
      assert.ok(item.nome.length > 0);
      assert.ok(item.quantidade > 0, item.nome);
      assert.ok(item.total > 0, item.nome);
      assert.ok(['un', 'kg'].includes(item.unidade), item.nome);
    }
  }
});

test('nenhum nome se repete dentro da mesma compra', () => {
  for (const compra of compras) {
    const nomes = compra.itens.map((i) => i.nome);
    assert.equal(new Set(nomes).size, nomes.length, `compra ${compra.numero}`);
  }
});

test('valores da compra 1 batem com os prints', () => {
  const arroz = achar(1, 'ARROZ PAR AGRODEZ TIPO1 1kg');
  assert.equal(arroz.quantidade, 2);
  assert.equal(arroz.total, 8.38);
  const batata = achar(1, 'BATATA LAVADA kg');
  assert.equal(batata.unidade, 'kg');
  assert.equal(batata.quantidade, 1.463);
  assert.equal(batata.total, 9.73);
  const leite = achar(1, 'LEITE PO FINISSIMO INT INS SAC 350g');
  assert.equal(leite.quantidade, 5);
  assert.equal(leite.total, 64.9);
});

test('valores da compra 2 batem com os prints', () => {
  assert.equal(achar(2, 'MAIONESE HEINZ FP 390g').total, 11.99);
  const arroz = achar(2, 'ARROZ PAR PRINCESA TP1 1kg');
  assert.equal(arroz.unidade, 'kg');
  assert.equal(arroz.total, 3.99);
});

test('o mesmo produto aparece nas duas compras com o mesmo nome', () => {
  const nome = 'VINAGRE GALO ALCOOL BARCELOS 3l';
  assert.equal(achar(1, nome).total, 7.94);
  assert.equal(achar(2, nome).total, 7.94);
});
