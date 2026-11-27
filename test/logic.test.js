import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parsePreco,
  precoUnitario,
  buscar,
  estatisticas,
  comparar,
  formatarPreco,
  formatarPct,
  normalizarCodigo,
  lerEtiqueta,
  filtrarProdutos,
} from '../src/logic.js';

test('parsePreco aceita vírgula e ponto', () => {
  assert.equal(parsePreco('13,98'), 13.98);
  assert.equal(parsePreco('13.98'), 13.98);
});

test('parsePreco recusa vazio, zero, negativo e texto', () => {
  assert.equal(parsePreco(''), null);
  assert.equal(parsePreco('0'), null);
  assert.equal(parsePreco('-2'), null);
  assert.equal(parsePreco('abc'), null);
});

test('precoUnitario divide o total pela quantidade', () => {
  assert.equal(precoUnitario(8.38, 2), 4.19);
  assert.equal(precoUnitario(9.73, 1.463), 6.65);
  assert.equal(precoUnitario(64.9, 5), 12.98);
});

const produtos = [
  { nome: 'LEITE PO FINISSIMO INT INS SAC 350g', unidade: 'un', precos: [12.98] },
  { nome: 'LEITE PO ITALAC INT INST SACHE 360g', unidade: 'un', precos: [13.98] },
  { nome: 'ARROZ PAR AGRODEZ TIPO1 1kg', unidade: 'un', precos: [4.19] },
];

test('buscar acha por pedaços, ignorando ordem, acento e maiúsculas', () => {
  assert.equal(buscar(produtos, 'leite po').length, 2);
  assert.equal(buscar(produtos, 'finiss').length, 1);
  assert.equal(buscar(produtos, 'PO LEITE').length, 2);
  assert.equal(buscar(produtos, 'agrodéz').length, 1);
});

test('buscar põe primeiro os nomes com as palavras juntas e na ordem digitada', () => {
  const com = [
    { nome: 'DOCE LEITE AVIACAO POTE 400g', unidade: 'un', precos: [11.98] },
    ...produtos,
  ];
  const nomes = buscar(com, 'leite po').map((p) => p.nome);
  assert.equal(nomes.length, 3);
  assert.ok(nomes[0].startsWith('LEITE PO'));
  assert.ok(nomes[1].startsWith('LEITE PO'));
  assert.equal(nomes[2], 'DOCE LEITE AVIACAO POTE 400g');
});

test('formatarPct usa vírgula e sinal', () => {
  assert.equal(formatarPct(7.7), '+7,7%');
  assert.equal(formatarPct(-4.8), '-4,8%');
  assert.equal(formatarPct(0), '0%');
});

test('buscar retorna vazio para consulta vazia ou sem resultado', () => {
  assert.deepEqual(buscar(produtos, ''), []);
  assert.deepEqual(buscar(produtos, 'xyz'), []);
});

test('buscar respeita o limite', () => {
  assert.equal(buscar(produtos, 'leite', 1).length, 1);
});

test('estatisticas devolve última, média e mínimo', () => {
  assert.deepEqual(estatisticas([11.9, 12.49, 12.98]), {
    ultima: 12.98,
    media: 12.46,
    minimo: 11.9,
  });
  assert.equal(estatisticas([]), null);
});

test('comparar classifica o preço de hoje contra a última compra', () => {
  assert.deepEqual(comparar(13.98, 12.98), { status: 'mais-caro', pct: 7.7 });
  assert.deepEqual(comparar(3.99, 4.19), { status: 'mais-barato', pct: -4.8 });
  assert.deepEqual(comparar(1.99, 1.99), { status: 'igual', pct: 0 });
  assert.deepEqual(comparar(6.5, null), { status: 'novo', pct: null });
});

test('formatarPreco usa R$ e vírgula', () => {
  assert.equal(formatarPreco(12.98), 'R$ 12,98');
  assert.equal(formatarPreco(5), 'R$ 5,00');
});

test('normalizarCodigo tira o zero do GTIN-14 e caracteres não numéricos', () => {
  assert.equal(normalizarCodigo('07891035216206'), '7891035216206');
  assert.equal(normalizarCodigo('7891035216206'), '7891035216206');
  assert.equal(normalizarCodigo(' 789-103 '), '789103');
});

test('lerEtiqueta extrai o preço da etiqueta de balança (código começando com 2)', () => {
  assert.deepEqual(lerEtiqueta('2001230009735'), { codigo: '2001230', preco: 9.73 });
  assert.deepEqual(lerEtiqueta('2123456123459'), { codigo: '2123456', preco: 123.45 });
});

test('lerEtiqueta mantém o código inteiro e sem preço nos produtos comuns', () => {
  assert.deepEqual(lerEtiqueta('7891035216206'), { codigo: '7891035216206', preco: null });
  assert.deepEqual(lerEtiqueta('07891035216206'), { codigo: '7891035216206', preco: null });
  assert.deepEqual(lerEtiqueta('20012300'), { codigo: '20012300', preco: null });
});

test('lerEtiqueta ignora etiqueta de balança com preço zerado', () => {
  assert.deepEqual(lerEtiqueta('2001230000000'), { codigo: '2001230', preco: null });
});

const CATALOGO = [
  { nome: 'LEITE PO ITALAC', unidade: 'un', precos: [12], codigo: '789' },
  { nome: 'ALHO kg', unidade: 'kg', precos: [20] },
  { nome: 'AÇÚCAR JÓIA', unidade: 'un', precos: [3] },
];
const nomes = (lista) => lista.map((p) => p.nome);

test('filtrarProdutos sem busca lista tudo em ordem alfabética', () => {
  assert.deepEqual(nomes(filtrarProdutos(CATALOGO, '', 'todos')), ['AÇÚCAR JÓIA', 'ALHO kg', 'LEITE PO ITALAC']);
});

test('filtrarProdutos busca sem acento e sem limite de resultados', () => {
  assert.deepEqual(nomes(filtrarProdutos(CATALOGO, 'acucar', 'todos')), ['AÇÚCAR JÓIA']);
  const muitos = Array.from({ length: 30 }, (_, i) => ({ nome: `ARROZ ${i}`, unidade: 'un', precos: [] }));
  assert.equal(filtrarProdutos(muitos, 'arroz', 'todos').length, 30);
});

test('filtrarProdutos aplica filtros de código e de kg', () => {
  assert.deepEqual(nomes(filtrarProdutos(CATALOGO, '', 'com-codigo')), ['LEITE PO ITALAC']);
  assert.deepEqual(nomes(filtrarProdutos(CATALOGO, '', 'sem-codigo')), ['AÇÚCAR JÓIA', 'ALHO kg']);
  assert.deepEqual(nomes(filtrarProdutos(CATALOGO, '', 'kg')), ['ALHO kg']);
  assert.deepEqual(nomes(filtrarProdutos(CATALOGO, 'leite', 'sem-codigo')), []);
});
