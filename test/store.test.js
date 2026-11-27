import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  estadoInicial,
  carregar,
  salvar,
  criarLista,
  adicionarItem,
  removerItem,
  totalLista,
  finalizarLista,
  buscarPorCodigo,
  vincularCodigo,
  desvincularCodigo,
  juntarProdutos,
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

const LISTA = { id: 'l1', nome: 'Compra 27/11', criadaEm: '2026-11-27' };
const comLista = () => criarLista(estadoInicial(compras), LISTA);
const itens = (estado, id = 'l1') => estado.listas.find((l) => l.id === id).itens;

test('estadoInicial agrupa o mesmo produto de compras diferentes e começa sem listas', () => {
  const estado = estadoInicial(compras);
  const vinagre = estado.produtos.find((p) => p.nome.startsWith('VINAGRE'));
  assert.deepEqual(vinagre.precos, [7.94, 7.94]);
  const arroz = estado.produtos.find((p) => p.nome.startsWith('ARROZ'));
  assert.equal(arroz.precos[0], 4.19);
  assert.deepEqual(estado.listas, []);
});

test('carregar usa os dados iniciais se o storage está vazio ou corrompido', () => {
  const esperado = estadoInicial(compras);
  assert.deepEqual(carregar(storageFalso(), compras), esperado);
  assert.deepEqual(carregar(storageFalso('{'), compras), esperado);
  assert.deepEqual(carregar(storageFalso(''), compras), esperado);
});

test('carregar migra o carrinho antigo para a lista "Compra de hoje" mantendo produtos', () => {
  const produtos = [{ nome: 'LEITE', unidade: 'un', precos: [5] }];
  const carrinho = [{ nome: 'LEITE', unidade: 'un', quantidade: 1, preco: 6 }];
  const estado = carregar(storageFalso(JSON.stringify({ produtos, carrinho })), compras);
  assert.deepEqual(estado.produtos, produtos);
  assert.equal(estado.listas.length, 1);
  assert.equal(estado.listas[0].nome, 'Compra de hoje');
  assert.deepEqual(estado.listas[0].itens, carrinho);
  assert.equal(estado.listas[0].finalizadaEm, null);
  assert.equal('carrinho' in estado, false);
});

test('carregar migra carrinho antigo vazio para nenhuma lista', () => {
  const produtos = [{ nome: 'LEITE', unidade: 'un', precos: [5] }];
  const estado = carregar(storageFalso(JSON.stringify({ produtos, carrinho: [] })), compras);
  assert.deepEqual(estado, { produtos, listas: [] });
});

test('salvar seguido de carregar devolve o mesmo estado', () => {
  const storage = storageFalso();
  const estado = adicionarItem(comLista(), 'l1', { nome: 'BISCOITO NOVO', unidade: 'un', quantidade: 1, preco: 6.5 });
  salvar(storage, estado);
  assert.deepEqual(carregar(storage, compras), estado);
});

test('criarLista coloca a lista nova aberta e vazia no início', () => {
  let estado = comLista();
  estado = criarLista(estado, { id: 'l2', nome: 'Outra', criadaEm: '2026-11-28' });
  assert.deepEqual(estado.listas.map((l) => l.id), ['l2', 'l1']);
  assert.deepEqual(estado.listas[0], { id: 'l2', nome: 'Outra', criadaEm: '2026-11-28', itens: [], finalizadaEm: null });
});

test('adicionarItem substitui item de mesmo nome só na lista indicada', () => {
  const item = { nome: 'LEITE', unidade: 'un', quantidade: 1, preco: 12.98 };
  let estado = criarLista(comLista(), { id: 'l2', nome: 'Outra', criadaEm: '2026-11-28' });
  estado = adicionarItem(estado, 'l1', item);
  estado = adicionarItem(estado, 'l1', { ...item, preco: 13.5 });
  assert.equal(itens(estado).length, 1);
  assert.equal(itens(estado)[0].preco, 13.5);
  assert.deepEqual(itens(estado, 'l2'), []);
});

test('removerItem tira o item pelo nome', () => {
  const estado = adicionarItem(comLista(), 'l1', { nome: 'LEITE', unidade: 'un', quantidade: 1, preco: 12.98 });
  assert.deepEqual(itens(removerItem(estado, 'l1', 'LEITE')), []);
});

test('totalLista soma preço vezes quantidade', () => {
  let estado = comLista();
  estado = adicionarItem(estado, 'l1', { nome: 'A', unidade: 'un', quantidade: 2, preco: 12.98 });
  estado = adicionarItem(estado, 'l1', { nome: 'B', unidade: 'un', quantidade: 1, preco: 3.99 });
  assert.equal(totalLista(estado.listas[0]), 29.95);
});

test('finalizarLista grava preços no histórico e marca a lista como concluída', () => {
  let estado = comLista();
  estado = adicionarItem(estado, 'l1', { nome: 'VINAGRE GALO ALCOOL BARCELOS 3l', unidade: 'un', quantidade: 1, preco: 8.5 });
  estado = adicionarItem(estado, 'l1', { nome: 'BISCOITO NOVO', unidade: 'un', quantidade: 1, preco: 6.5 });
  const final = finalizarLista(estado, 'l1', '2026-11-27T19:30');
  const vinagre = final.produtos.find((p) => p.nome.startsWith('VINAGRE'));
  assert.deepEqual(vinagre.precos, [7.94, 7.94, 8.5]);
  assert.deepEqual(final.produtos.find((p) => p.nome === 'BISCOITO NOVO').precos, [6.5]);
  assert.equal(final.listas[0].finalizadaEm, '2026-11-27T19:30');
  assert.equal(itens(final).length, 2);
});

test('finalizarLista não regrava lista vazia nem lista já concluída', () => {
  const vazia = comLista();
  assert.equal(finalizarLista(vazia, 'l1', 'x'), vazia);
  let estado = adicionarItem(comLista(), 'l1', { nome: 'A', unidade: 'un', quantidade: 1, preco: 2 });
  estado = finalizarLista(estado, 'l1', 'x');
  assert.equal(finalizarLista(estado, 'l1', 'y'), estado);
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

test('finalizarLista grava o código do item no produto', () => {
  let estado = adicionarItem(comLista(), 'l1', { nome: 'VEJA NOVO', unidade: 'un', quantidade: 1, preco: 4, codigo: '789' });
  const final = finalizarLista(estado, 'l1', 'x');
  assert.equal(buscarPorCodigo(final, '789').nome, 'VEJA NOVO');
});

test('desvincularCodigo remove o código só do produto indicado', () => {
  let estado = estadoInicial(compras);
  const [a, b] = estado.produtos;
  estado = vincularCodigo(estado, a.nome, '123');
  estado = vincularCodigo(estado, b.nome, '456');
  estado = desvincularCodigo(estado, a.nome);
  assert.equal(buscarPorCodigo(estado, '123'), null);
  assert.equal(buscarPorCodigo(estado, '456').nome, b.nome);
  assert.equal('codigo' in estado.produtos.find((p) => p.nome === a.nome), false);
});

const bancoParaJuntar = () => ({
  produtos: [
    { nome: 'ACUCAR JOIA', unidade: 'un', precos: [2.5, 2.8], codigo: '111' },
    { nome: 'AÇÚCAR JÓIA 1kg', unidade: 'un', precos: [2.97] },
    { nome: 'LEITE', unidade: 'un', precos: [5] },
  ],
  listas: [
    { id: 'a', nome: 'A', criadaEm: null, finalizadaEm: null, itens: [{ nome: 'ACUCAR JOIA', unidade: 'un', quantidade: 1, preco: 3 }] },
  ],
});

test('juntarProdutos passa histórico e código da origem para o destino e remove a origem', () => {
  const estado = juntarProdutos(bancoParaJuntar(), 'ACUCAR JOIA', 'AÇÚCAR JÓIA 1kg');
  assert.deepEqual(estado.produtos.map((p) => p.nome), ['AÇÚCAR JÓIA 1kg', 'LEITE']);
  assert.deepEqual(estado.produtos[0], { nome: 'AÇÚCAR JÓIA 1kg', unidade: 'un', precos: [2.5, 2.8, 2.97], codigo: '111' });
});

test('juntarProdutos mantém o código do destino quando ele já tem um', () => {
  const banco = bancoParaJuntar();
  banco.produtos[1].codigo = '222';
  const estado = juntarProdutos(banco, 'ACUCAR JOIA', 'AÇÚCAR JÓIA 1kg');
  assert.equal(estado.produtos[0].codigo, '222');
});

test('juntarProdutos renomeia os itens das listas para o destino', () => {
  const estado = juntarProdutos(bancoParaJuntar(), 'ACUCAR JOIA', 'AÇÚCAR JÓIA 1kg');
  assert.equal(estado.listas[0].itens[0].nome, 'AÇÚCAR JÓIA 1kg');
});

test('juntarProdutos ignora origem igual ao destino ou inexistente', () => {
  const banco = bancoParaJuntar();
  assert.equal(juntarProdutos(banco, 'LEITE', 'LEITE'), banco);
  assert.equal(juntarProdutos(banco, 'NADA', 'LEITE'), banco);
});
