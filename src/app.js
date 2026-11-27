import {
  buscar,
  comparar,
  estatisticas,
  formatarPct,
  formatarPreco,
  lerEtiqueta,
  parsePreco,
  precoUnitario,
} from './logic.js';
import {
  adicionarAoCarrinho,
  buscarPorCodigo,
  carregar,
  finalizarCompra,
  removerDoCarrinho,
  salvar,
  totalCarrinho,
  vincularCodigo,
} from './store.js';
import { iniciarScanner } from './scanner.js';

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
  escanear: $('escanear'),
  scanner: $('scanner'),
  video: $('video'),
  fecharScanner: $('fechar-scanner'),
  avisoCodigo: $('aviso-codigo'),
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
let codigoPendente = null;
let totalEtiqueta = null;
let pararScanner = null;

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
    li.addEventListener('click', () => escolher(produto, false, etiquetaPendente()));
    el.sugestoes.append(li);
  }
  const cadastrar = document.createElement('li');
  cadastrar.className = 'novo';
  cadastrar.textContent = `Cadastrar novo: ${consulta}`;
  cadastrar.addEventListener('click', () =>
    escolher({ nome: consulta.toUpperCase(), unidade: 'un', precos: [] }, true, etiquetaPendente()),
  );
  el.sugestoes.append(cadastrar);
  el.sugestoes.hidden = false;
}

const etiquetaPendente = () => (codigoPendente ? totalEtiqueta : null);
const textoPreco = (valor) => valor.toFixed(2).replace('.', ',');

function escolher(produto, ehNovo, total = null) {
  totalEtiqueta = total;
  if (!codigoPendente) el.avisoCodigo.hidden = true;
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
  aplicarEtiqueta();
}

function aplicarEtiqueta() {
  const porKg = unidadeAtual() === 'kg';
  if (totalEtiqueta !== null && porKg) {
    el.preco.value = '';
    el.quantidade.value = '';
    el.quantidade.placeholder = `peso (etiqueta ${formatarPreco(totalEtiqueta)})`;
  } else {
    el.quantidade.placeholder = '';
    if (totalEtiqueta !== null) el.preco.value = textoPreco(totalEtiqueta);
  }
  atualizarVeredito();
  (totalEtiqueta !== null && porKg ? el.quantidade : el.preco).focus();
}

function precoPelaEtiqueta() {
  const peso = parsePreco(el.quantidade.value);
  if (totalEtiqueta === null || unidadeAtual() !== 'kg' || peso === null) return;
  el.preco.value = textoPreco(precoUnitario(totalEtiqueta, peso));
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
el.quantidade.addEventListener('input', () => {
  precoPelaEtiqueta();
  atualizarVeredito();
});
el.unidade.addEventListener('change', () => {
  mostrarHistorico();
  aplicarEtiqueta();
});

el.adicionar.addEventListener('click', () => {
  const codigo = codigoPendente ?? undefined;
  estado = adicionarAoCarrinho(estado, {
    nome: selecionado.nome,
    unidade: unidadeAtual(),
    quantidade: parsePreco(el.quantidade.value),
    preco: parsePreco(el.preco.value),
    codigo,
  });
  if (codigo && !novo) estado = vincularCodigo(estado, selecionado.nome, codigo);
  codigoPendente = null;
  totalEtiqueta = null;
  el.avisoCodigo.hidden = true;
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

function fecharScanner() {
  pararScanner?.();
  pararScanner = null;
  el.scanner.hidden = true;
}

function aoLerCodigo(bruto) {
  fecharScanner();
  const { codigo, preco } = lerEtiqueta(bruto);
  const produto = buscarPorCodigo(estado, codigo);
  if (produto) {
    codigoPendente = null;
    escolher(produto, false, preco);
    return;
  }
  codigoPendente = codigo;
  totalEtiqueta = preco;
  el.detalhe.hidden = true;
  const etiqueta = preco === null ? '' : ` (etiqueta ${formatarPreco(preco)})`;
  el.avisoCodigo.textContent = `Código ${codigo}${etiqueta} ainda não cadastrado. Busque o produto para vincular, ou cadastre um novo.`;
  el.avisoCodigo.hidden = false;
  el.busca.focus();
}

el.escanear.addEventListener('click', async () => {
  el.scanner.hidden = false;
  try {
    pararScanner = await iniciarScanner(el.video, aoLerCodigo);
  } catch {
    fecharScanner();
    alert('Não consegui abrir a câmera. Verifique a permissão e se o site está em HTTPS.');
  }
});
el.fecharScanner.addEventListener('click', fecharScanner);

const compras = await (await fetch('data/compras.json')).json();
estado = carregar(localStorage, compras);
desenharCarrinho();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
