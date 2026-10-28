import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  estadoInicial,
  carregar,
  salvar,
  adicionarAoCarrinho,
  removerDoCarrinho,
  totalCarrinho,
  finalizarCompra,
  buscarPorCodigo,
  vincularCodigo,
} from '../src/store.js';

const compras = {
  compras: [
    {
      numero: 1,
      itens: [
        { nome: 'ARROZ PAR AGRODEZ TIPO1 1kg', unidade: 'un', quantidade: 2, total: 8.38 },
        { nome: 'VINAGRE GALO ALCOOL BARCELOS 3l', unidade: 'un', quantidade: 1, total: 7.94 },
      ],
    },
    {
      numero: 2,
      itens: [
        { nome: 'VINAGRE GALO ALCOOL BARCELOS 3l', unidade: 'un', quantidade: 1, total: 7.94 },
      ],
    },
  ],
};

const storageFalso = (conteudo) => {
  const dados = new Map(conteudo === undefined ? [] : [['compras-mercado-v1', conteudo]]);
  return {
    getItem: (chave) => dados.get(chave) ?? null,
    setItem: (chave, valor) => dados.set(chave, valor),
  };
};

test('estadoInicial agrupa o mesmo produto de compras diferentes', () => {
  const estado = estadoInicial(compras);
  const vinagre = estado.produtos.find((p) => p.nome.startsWith('VINAGRE'));
  assert.deepEqual(vinagre.precos, [7.94, 7.94]);
  const arroz = estado.produtos.find((p) => p.nome.startsWith('ARROZ'));
  assert.equal(arroz.precos[0], 4.19);
  assert.deepEqual(estado.carrinho, []);
});

test('carregar usa os dados iniciais se o storage está vazio ou corrompido', () => {
  const esperado = estadoInicial(compras);
  assert.deepEqual(carregar(storageFalso(), compras), esperado);
  assert.deepEqual(carregar(storageFalso('{'), compras), esperado);
  assert.deepEqual(carregar(storageFalso(''), compras), esperado);
});

test('salvar seguido de carregar devolve o mesmo estado', () => {
  const storage = storageFalso();
  const estado = adicionarAoCarrinho(estadoInicial(compras), {
    nome: 'BISCOITO NOVO',
    unidade: 'un',
    quantidade: 1,
    preco: 6.5,
  });
  salvar(storage, estado);
  assert.deepEqual(carregar(storage, compras), estado);
});

test('adicionarAoCarrinho substitui item de mesmo nome', () => {
  const item = { nome: 'LEITE', unidade: 'un', quantidade: 1, preco: 12.98 };
  let estado = adicionarAoCarrinho(estadoInicial(compras), item);
  estado = adicionarAoCarrinho(estado, { ...item, preco: 13.5 });
  assert.equal(estado.carrinho.length, 1);
  assert.equal(estado.carrinho[0].preco, 13.5);
});

test('removerDoCarrinho tira o item pelo nome', () => {
  const item = { nome: 'LEITE', unidade: 'un', quantidade: 1, preco: 12.98 };
  const estado = adicionarAoCarrinho(estadoInicial(compras), item);
  assert.deepEqual(removerDoCarrinho(estado, 'LEITE').carrinho, []);
});

test('totalCarrinho soma preço vezes quantidade', () => {
  let estado = estadoInicial(compras);
  estado = adicionarAoCarrinho(estado, { nome: 'A', unidade: 'un', quantidade: 2, preco: 12.98 });
  estado = adicionarAoCarrinho(estado, { nome: 'B', unidade: 'un', quantidade: 1, preco: 3.99 });
  assert.equal(totalCarrinho(estado), 29.95);
});

test('finalizarCompra grava preços no histórico e esvazia o carrinho', () => {
  let estado = estadoInicial(compras);
  estado = adicionarAoCarrinho(estado, {
    nome: 'VINAGRE GALO ALCOOL BARCELOS 3l',
    unidade: 'un',
    quantidade: 1,
    preco: 8.5,
  });
  estado = adicionarAoCarrinho(estado, {
    nome: 'BISCOITO NOVO',
    unidade: 'un',
    quantidade: 1,
    preco: 6.5,
  });
  const final = finalizarCompra(estado);
  const vinagre = final.produtos.find((p) => p.nome.startsWith('VINAGRE'));
  assert.deepEqual(vinagre.precos, [7.94, 7.94, 8.5]);
  const novo = final.produtos.find((p) => p.nome === 'BISCOITO NOVO');
  assert.deepEqual(novo.precos, [6.5]);
  assert.deepEqual(final.carrinho, []);
});

test('finalizarCompra com carrinho vazio devolve o mesmo estado', () => {
  const estado = estadoInicial(compras);
  assert.equal(finalizarCompra(estado), estado);
});

test('vincularCodigo associa o código e buscarPorCodigo encontra', () => {
  let estado = estadoInicial(compras);
  const nome = estado.produtos[0].nome;
  estado = vincularCodigo(estado, nome, '123');
  assert.equal(buscarPorCodigo(estado, '123').nome, nome);
  assert.equal(buscarPorCodigo(estado, '999'), null);
});

test('vincularCodigo move o código se já pertencia a outro produto', () => {
  let estado = estadoInicial(compras);
  const [a, b] = estado.produtos;
  estado = vincularCodigo(estado, a.nome, '123');
  estado = vincularCodigo(estado, b.nome, '123');
  assert.equal(buscarPorCodigo(estado, '123').nome, b.nome);
});

test('finalizarCompra grava o código do item no produto', () => {
  let estado = estadoInicial(compras);
  estado = adicionarAoCarrinho(estado, { nome: 'VEJA NOVO', unidade: 'un', quantidade: 1, preco: 4, codigo: '789' });
  const final = finalizarCompra(estado);
  assert.equal(buscarPorCodigo(final, '789').nome, 'VEJA NOVO');
});
