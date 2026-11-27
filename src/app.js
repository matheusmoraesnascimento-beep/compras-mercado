import {
  buscar,
  comparar,
  estatisticas,
  filtrarProdutos,
  formatarPct,
  formatarPreco,
  lerEtiqueta,
  parsePreco,
  precoUnitario,
} from './logic.js';
import {
  adicionarItem,
  buscarPorCodigo,
  carregar,
  criarLista,
  desvincularCodigo,
  juntarProdutos,
  finalizarLista,
  removerItem,
  salvar,
  totalLista,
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
  titulo: $('titulo'),
  voltar: $('voltar'),
  inicio: $('inicio'),
  telaLista: $('tela-lista'),
  rodape: $('rodape'),
  edicao: $('edicao'),
  avisoConcluida: $('aviso-concluida'),
  nomeLista: $('nome-lista'),
  criarLista: $('criar-lista'),
  semListas: $('sem-listas'),
  tituloAbertas: $('titulo-abertas'),
  listasAbertas: $('listas-abertas'),
  tituloConcluidas: $('titulo-concluidas'),
  listasConcluidas: $('listas-concluidas'),
  abrirProdutos: $('abrir-produtos'),
  telaProdutos: $('tela-produtos'),
  buscaProdutos: $('busca-produtos'),
  filtros: $('filtros'),
  contagem: $('contagem'),
  listaProdutos: $('lista-produtos'),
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
let listaAtual = null;
let filtroAtual = 'todos';
let produtoAberto = null;

const lista = () => estado.listas.find((l) => l.id === listaAtual);
const dataCurta = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const contarItens = (n) => `${n} ${n === 1 ? 'item' : 'itens'}`;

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
  el.rotuloPreco.textContent = unidadeAtual() === 'kg' ? 'Preço por kg' : 'Preço';
  preencherHistorico(el.historico, selecionado.precos);
}

function preencherHistorico(container, precos) {
  container.replaceChildren();
  const stats = estatisticas(precos);
  if (!stats) {
    container.textContent = 'Sem histórico ainda.';
    return;
  }
  precos
    .map((preco, i) => ({ preco, compra: i + 1 }))
    .reverse()
    .forEach(({ preco, compra }) => {
      const linha = document.createElement('div');
      linha.className = 'linha-hist';
      linha.innerHTML = `<span>Compra ${compra}</span><span>${formatarPreco(preco)}</span>`;
      container.append(linha);
    });
  const resumo = document.createElement('div');
  resumo.className = 'resumo';
  resumo.textContent = `Média ${formatarPreco(stats.media)} · Mais barato ${formatarPreco(stats.minimo)}`;
  container.append(resumo);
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

function desenharItens() {
  const atual = lista();
  const concluida = Boolean(atual.finalizadaEm);
  el.carrinho.replaceChildren();
  for (const item of atual.itens) {
    const produto = estado.produtos.find((p) => p.nome === item.nome);
    const precos = produto ? produto.precos : [];
    const anterior = concluida ? precos[precos.lastIndexOf(item.preco) - 1] ?? null : ultimaDe(precos);
    const { status, pct } = comparar(item.preco, anterior);
    const li = document.createElement('li');
    const info = document.createElement('div');
    info.className = 'info';
    info.textContent = `${item.nome} · ${item.quantidade} × ${formatarPreco(item.preco)}`;
    const tag = document.createElement('span');
    tag.className = `tag ${status}`;
    tag.textContent = pct === null ? 'novo' : status === 'igual' ? 'igual' : formatarPct(pct);
    li.append(info, tag);
    if (!concluida) {
      const remover = document.createElement('button');
      remover.className = 'remover';
      remover.textContent = '×';
      remover.setAttribute('aria-label', `Remover ${item.nome}`);
      remover.addEventListener('click', () => {
        estado = removerItem(estado, listaAtual, item.nome);
        atualizar();
      });
      li.append(remover);
    }
    el.carrinho.append(li);
  }
  el.total.textContent = `${contarItens(atual.itens.length)} · ${formatarPreco(totalLista(atual))}`;
  el.finalizar.hidden = concluida;
  el.finalizar.disabled = atual.itens.length === 0;
  el.edicao.hidden = concluida;
  el.avisoConcluida.hidden = !concluida;
  if (concluida) el.avisoConcluida.textContent = `Compra finalizada em ${dataCurta(atual.finalizadaEm)}. Só consulta.`;
}

function desenharInicio() {
  const abertas = estado.listas.filter((l) => !l.finalizadaEm);
  const concluidas = estado.listas.filter((l) => l.finalizadaEm);
  const preencher = (ul, listas) => {
    ul.replaceChildren();
    for (const l of listas) {
      const li = document.createElement('li');
      const nome = document.createElement('div');
      nome.className = 'nome';
      nome.textContent = l.nome;
      const meta = document.createElement('div');
      meta.className = 'meta';
      const quando = l.finalizadaEm ? `finalizada ${dataCurta(l.finalizadaEm)}` : l.criadaEm ? `criada ${dataCurta(l.criadaEm)}` : 'aberta';
      meta.textContent = `${contarItens(l.itens.length)} · ${formatarPreco(totalLista(l))} · ${quando}`;
      li.append(nome, meta);
      li.addEventListener('click', () => abrirLista(l.id));
      ul.append(li);
    }
  };
  preencher(el.listasAbertas, abertas);
  preencher(el.listasConcluidas, concluidas);
  el.semListas.hidden = estado.listas.length > 0;
  el.abrirProdutos.textContent = `📦 Produtos do banco (${estado.produtos.length})`;
  el.tituloAbertas.hidden = abertas.length === 0;
  el.tituloConcluidas.hidden = concluidas.length === 0;
}

function mostrarTela(destino) {
  fecharScanner();
  const naLista = destino !== null && destino !== 'produtos';
  listaAtual = naLista ? destino : null;
  codigoPendente = null;
  totalEtiqueta = null;
  selecionado = null;
  el.detalhe.hidden = true;
  el.sugestoes.hidden = true;
  el.avisoCodigo.hidden = true;
  el.busca.value = '';
  el.inicio.hidden = destino !== null;
  el.telaLista.hidden = !naLista;
  el.telaProdutos.hidden = destino !== 'produtos';
  el.rodape.hidden = !naLista;
  el.voltar.hidden = destino === null;
  if (destino === null) {
    el.titulo.textContent = 'Minhas listas';
    desenharInicio();
  } else if (destino === 'produtos') {
    el.titulo.textContent = 'Produtos do banco';
    desenharProdutos();
  } else {
    el.titulo.textContent = lista().nome;
    desenharItens();
  }
  window.scrollTo(0, 0);
}

function abrirLista(id) {
  history.pushState({ lista: id }, '');
  mostrarTela(id);
}

function desenharProdutos() {
  const achados = filtrarProdutos(estado.produtos, el.buscaProdutos.value, filtroAtual);
  el.contagem.textContent = `${achados.length} de ${estado.produtos.length} produtos`;
  el.listaProdutos.replaceChildren();
  for (const produto of achados) {
    const li = document.createElement('li');
    const topo = document.createElement('div');
    topo.className = 'abrir';
    const nome = document.createElement('div');
    nome.className = 'nome';
    nome.textContent = produto.nome;
    const meta = document.createElement('div');
    meta.className = 'meta';
    const ultima = ultimaDe(produto.precos);
    const preco = ultima === null ? 'sem preço' : `último ${formatarPreco(ultima)}${produto.unidade === 'kg' ? '/kg' : ''}`;
    meta.textContent = `${preco} · ${produto.codigo ? `código ${produto.codigo}` : 'sem código'}`;
    topo.append(nome, meta);
    topo.addEventListener('click', () => {
      produtoAberto = produtoAberto === produto.nome ? null : produto.nome;
      desenharProdutos();
    });
    li.append(topo);
    if (produtoAberto === produto.nome) li.append(fichaProduto(produto));
    el.listaProdutos.append(li);
  }
}

function fichaProduto(produto) {
  const ficha = document.createElement('div');
  ficha.className = 'ficha';
  const historico = document.createElement('div');
  historico.className = 'historico';
  preencherHistorico(historico, produto.precos);
  const linha = document.createElement('div');
  linha.className = 'codigo-linha';
  const campo = document.createElement('input');
  campo.inputMode = 'numeric';
  campo.placeholder = produto.codigo ? 'Trocar código' : 'Digite o código';
  const vincular = document.createElement('button');
  vincular.type = 'button';
  vincular.textContent = 'Vincular';
  vincular.addEventListener('click', () => vincularManual(produto.nome, campo.value));
  linha.append(campo, vincular);
  const ler = document.createElement('button');
  ler.type = 'button';
  ler.className = 'secundario';
  ler.textContent = '📷 Ler código';
  ler.addEventListener('click', () =>
    abrirScanner((bruto) => {
      fecharScanner();
      vincularManual(produto.nome, bruto);
    }),
  );
  ficha.append(historico, ler, linha);
  if (produto.codigo) {
    const remover = document.createElement('button');
    remover.type = 'button';
    remover.className = 'perigo';
    remover.textContent = `Remover código ${produto.codigo}`;
    remover.addEventListener('click', () => {
      estado = desvincularCodigo(estado, produto.nome);
      salvar(localStorage, estado);
      desenharProdutos();
    });
    ficha.append(remover);
  }
  ficha.append(painelJuntar(produto));
  return ficha;
}

function painelJuntar(produto) {
  const painel = document.createElement('div');
  const abrir = document.createElement('button');
  abrir.type = 'button';
  abrir.className = 'perigo';
  abrir.textContent = 'Juntar com outro produto';
  const area = document.createElement('div');
  area.className = 'juntar';
  area.hidden = true;
  const dica = document.createElement('p');
  dica.className = 'contagem';
  dica.textContent = `Escolha o produto que fica. "${produto.nome}" deixa de existir e o histórico dele passa para o escolhido.`;
  const campo = document.createElement('input');
  campo.type = 'search';
  campo.placeholder = 'Procurar o produto que fica';
  const opcoes = document.createElement('ul');
  opcoes.className = 'sugestoes';
  opcoes.hidden = true;
  campo.addEventListener('input', () => {
    const outros = estado.produtos.filter((p) => p.nome !== produto.nome);
    opcoes.replaceChildren();
    for (const alvo of buscar(outros, campo.value)) {
      const li = document.createElement('li');
      li.textContent = alvo.nome;
      li.addEventListener('click', () => juntar(produto.nome, alvo.nome));
      opcoes.append(li);
    }
    opcoes.hidden = opcoes.children.length === 0;
  });
  abrir.addEventListener('click', () => {
    area.hidden = !area.hidden;
    if (!area.hidden) campo.focus();
  });
  area.append(dica, campo, opcoes);
  painel.append(abrir, area);
  return painel;
}

function juntar(origem, destino) {
  if (!confirm(`Juntar "${origem}" em "${destino}"?\n\n"${origem}" deixa de existir; o histórico de preços dele passa para "${destino}".`)) return;
  estado = juntarProdutos(estado, origem, destino);
  salvar(localStorage, estado);
  produtoAberto = destino;
  el.buscaProdutos.value = '';
  desenharProdutos();
  el.listaProdutos.querySelector('.ficha')?.scrollIntoView({ block: 'center' });
}

function vincularManual(nome, bruto) {
  const { codigo } = lerEtiqueta(bruto);
  if (!codigo) return;
  const dono = buscarPorCodigo(estado, codigo);
  if (dono && dono.nome !== nome && !confirm(`O código ${codigo} está em "${dono.nome}". Mover para "${nome}"?`)) return;
  estado = vincularCodigo(estado, nome, codigo);
  salvar(localStorage, estado);
  desenharProdutos();
}

function atualizar() {
  salvar(localStorage, estado);
  desenharItens();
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
  estado = adicionarItem(estado, listaAtual, {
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
  estado = finalizarLista(estado, listaAtual, new Date().toISOString());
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

async function abrirScanner(aoLer) {
  el.scanner.hidden = false;
  try {
    pararScanner = await iniciarScanner(el.video, aoLer);
  } catch {
    fecharScanner();
    alert('Não consegui abrir a câmera. Verifique a permissão e se o site está em HTTPS.');
  }
}

el.escanear.addEventListener('click', () => abrirScanner(aoLerCodigo));
el.fecharScanner.addEventListener('click', fecharScanner);

const compras = await (await fetch('data/compras.json')).json();
estado = carregar(localStorage, compras);

el.criarLista.addEventListener('click', () => {
  const agora = new Date();
  const nome = el.nomeLista.value.trim() || `Compra ${dataCurta(agora.toISOString())}`;
  const id = agora.getTime().toString(36);
  estado = criarLista(estado, { id, nome, criadaEm: agora.toISOString() });
  salvar(localStorage, estado);
  el.nomeLista.value = '';
  abrirLista(id);
});
el.voltar.addEventListener('click', () => history.back());
el.abrirProdutos.addEventListener('click', () => {
  history.pushState({ produtos: true }, '');
  mostrarTela('produtos');
});
el.buscaProdutos.addEventListener('input', () => {
  produtoAberto = null;
  desenharProdutos();
});
el.filtros.addEventListener('click', (evento) => {
  const botao = evento.target.closest('button[data-filtro]');
  if (!botao) return;
  filtroAtual = botao.dataset.filtro;
  for (const b of el.filtros.children) b.classList.toggle('ativo', b === botao);
  produtoAberto = null;
  desenharProdutos();
});
window.addEventListener('popstate', (evento) => {
  const id = evento.state?.lista;
  if (evento.state?.produtos) mostrarTela('produtos');
  else mostrarTela(id && estado.listas.some((l) => l.id === id) ? id : null);
});

history.replaceState(null, '');
mostrarTela(null);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
