import {
  buscar,
  comparar,
  estatisticas,
  formatarPct,
  formatarPreco,
  parsePreco,
} from './logic.js';
import {
  adicionarAoCarrinho,
  carregar,
  finalizarCompra,
  removerDoCarrinho,
  salvar,
  totalCarrinho,
} from './store.js';

const $ = (id) => document.getElementById(id);
const el = {
  busca: $('busca'),
  sugestoes: $('sugestoes'),
  detalhe: $('detalhe'),
  nome: $('produto-nome'),
  historico: $('historico'),
  campoUnidade: $('campo-unidade'),
  unidade: $('unidade'),
  rotuloPreco: $('rotulo-preco'),
  preco: $('preco'),
  quantidade: $('quantidade'),
  veredito: $('veredito'),
  adicionar: $('adicionar'),
  carrinho: $('carrinho'),
  total: $('total'),
  finalizar: $('finalizar'),
};

const TEXTO_VEREDITO = {
  'mais-caro': (pct) => `${formatarPct(pct)} mais caro que a última`,
  'mais-barato': (pct) => `${formatarPct(Math.abs(pct))} mais barato que a última`,
  igual: () => 'Igual à última compra',
  novo: () => 'Item novo, sem histórico',
};

let estado;
let selecionado = null;
let novo = false;

const unidadeAtual = () => (novo ? el.unidade.value : selecionado.unidade);
const ultimaDe = (precos) => (precos.length ? precos[precos.length - 1] : null);

function mostrarSugestoes() {
  const consulta = el.busca.value.trim();
  const achados = buscar(estado.produtos, consulta);
  el.sugestoes.replaceChildren();
  if (!consulta) {
    el.sugestoes.hidden = true;
    return;
  }
  for (const produto of achados) {
    const li = document.createElement('li');
    li.textContent = produto.nome;
    li.addEventListener('click', () => escolher(produto, false));
    el.sugestoes.append(li);
  }
  const cadastrar = document.createElement('li');
  cadastrar.className = 'novo';
  cadastrar.textContent = `Cadastrar novo: ${consulta}`;
  cadastrar.addEventListener('click', () =>
    escolher({ nome: consulta.toUpperCase(), unidade: 'un', precos: [] }, true),
  );
  el.sugestoes.append(cadastrar);
  el.sugestoes.hidden = false;
}

function escolher(produto, ehNovo) {
  selecionado = produto;
  novo = ehNovo;
  el.sugestoes.hidden = true;
  el.busca.value = '';
  el.detalhe.hidden = false;
  el.nome.textContent = produto.nome;
  el.campoUnidade.hidden = !ehNovo;
  el.unidade.value = 'un';
  el.preco.value = '';
  el.quantidade.value = '1';
  mostrarHistorico();
  atualizarVeredito();
  el.preco.focus();
}

function mostrarHistorico() {
  el.historico.replaceChildren();
  const { precos } = selecionado;
  const stats = estatisticas(precos);
  el.rotuloPreco.textContent = unidadeAtual() === 'kg' ? 'Preço por kg' : 'Preço';
  if (!stats) {
    el.historico.textContent = 'Sem histórico ainda.';
    return;
  }
  precos
    .map((preco, i) => ({ preco, compra: i + 1 }))
    .reverse()
    .forEach(({ preco, compra }) => {
      const linha = document.createElement('div');
      linha.className = 'linha-hist';
      linha.innerHTML = `<span>Compra ${compra}</span><span>${formatarPreco(preco)}</span>`;
      el.historico.append(linha);
    });
  const resumo = document.createElement('div');
  resumo.className = 'resumo';
  resumo.textContent = `Média ${formatarPreco(stats.media)} · Mais barato ${formatarPreco(stats.minimo)}`;
  el.historico.append(resumo);
}

function atualizarVeredito() {
  const preco = parsePreco(el.preco.value);
  const quantidade = parsePreco(el.quantidade.value);
  el.adicionar.disabled = preco === null || quantidade === null;
  if (preco === null) {
    el.veredito.className = 'veredito neutro';
    el.veredito.textContent = 'Digite o preço';
    return;
  }
  const { status, pct } = comparar(preco, ultimaDe(selecionado.precos));
  el.veredito.className = `veredito ${status}`;
  el.veredito.textContent = TEXTO_VEREDITO[status](pct);
}

function desenharCarrinho() {
  el.carrinho.replaceChildren();
  for (const item of estado.carrinho) {
    const produto = estado.produtos.find((p) => p.nome === item.nome);
    const { status, pct } = comparar(item.preco, produto ? ultimaDe(produto.precos) : null);
    const li = document.createElement('li');
    const info = document.createElement('div');
    info.className = 'info';
    info.textContent = `${item.nome} · ${item.quantidade} × ${formatarPreco(item.preco)}`;
    const tag = document.createElement('span');
    tag.className = `tag ${status}`;
    tag.textContent = pct === null ? 'novo' : status === 'igual' ? 'igual' : formatarPct(pct);
    const remover = document.createElement('button');
    remover.className = 'remover';
    remover.textContent = '×';
    remover.setAttribute('aria-label', `Remover ${item.nome}`);
    remover.addEventListener('click', () => {
      estado = removerDoCarrinho(estado, item.nome);
      atualizar();
    });
    li.append(info, tag, remover);
    el.carrinho.append(li);
  }
  const n = estado.carrinho.length;
  el.total.textContent = `${n} ${n === 1 ? 'item' : 'itens'} · ${formatarPreco(totalCarrinho(estado))}`;
  el.finalizar.disabled = n === 0;
}

function atualizar() {
  salvar(localStorage, estado);
  desenharCarrinho();
}

el.busca.addEventListener('input', mostrarSugestoes);
el.preco.addEventListener('input', atualizarVeredito);
el.quantidade.addEventListener('input', atualizarVeredito);
el.unidade.addEventListener('change', mostrarHistorico);

el.adicionar.addEventListener('click', () => {
  estado = adicionarAoCarrinho(estado, {
    nome: selecionado.nome,
    unidade: unidadeAtual(),
    quantidade: parsePreco(el.quantidade.value),
    preco: parsePreco(el.preco.value),
  });
  el.detalhe.hidden = true;
  selecionado = null;
  atualizar();
  el.busca.focus();
});

el.finalizar.addEventListener('click', () => {
  if (!confirm('Finalizar a compra e gravar os preços no histórico?')) return;
  estado = finalizarCompra(estado);
  atualizar();
});

const compras = await (await fetch('data/compras.json')).json();
estado = carregar(localStorage, compras);
desenharCarrinho();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
