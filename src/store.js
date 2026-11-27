import { normalizar, precoUnitario } from './logic.js';

const CHAVE = 'compras-mercado-v1';

export function estadoInicial(compras) {
  const porNome = new Map();
  for (const compra of compras.compras) {
    for (const item of compra.itens) {
      const chave = normalizar(item.nome);
      if (!porNome.has(chave)) {
        porNome.set(chave, { nome: item.nome, unidade: item.unidade, precos: [] });
      }
      porNome.get(chave).precos.push(precoUnitario(item.total, item.quantidade));
    }
  }
  return { produtos: [...porNome.values()], listas: [] };
}

export function carregar(storage, compras) {
  try {
    const estado = JSON.parse(storage.getItem(CHAVE));
    if (Array.isArray(estado?.produtos) && Array.isArray(estado?.listas)) return estado;
    if (Array.isArray(estado?.produtos) && Array.isArray(estado?.carrinho)) return migrarCarrinho(estado);
  } catch {
    // JSON corrompido: cai nos dados iniciais
  }
  return estadoInicial(compras);
}

function migrarCarrinho({ produtos, carrinho }) {
  const listas = carrinho.length
    ? [{ id: 'migrada', nome: 'Compra de hoje', criadaEm: null, itens: carrinho, finalizadaEm: null }]
    : [];
  return { produtos, listas };
}

export function salvar(storage, estado) {
  storage.setItem(CHAVE, JSON.stringify(estado));
}

const mudarItens = (estado, id, mudar) => ({
  ...estado,
  listas: estado.listas.map((l) => (l.id === id ? { ...l, itens: mudar(l.itens) } : l)),
});

export function criarLista(estado, { id, nome, criadaEm }) {
  return { ...estado, listas: [{ id, nome, criadaEm, itens: [], finalizadaEm: null }, ...estado.listas] };
}

export function adicionarItem(estado, id, item) {
  return mudarItens(estado, id, (itens) => [...itens.filter((i) => i.nome !== item.nome), item]);
}

export function removerItem(estado, id, nome) {
  return mudarItens(estado, id, (itens) => itens.filter((i) => i.nome !== nome));
}

export function buscarPorCodigo(estado, codigo) {
  return estado.produtos.find((p) => p.codigo === codigo) ?? null;
}

export function vincularCodigo(estado, nome, codigo) {
  const produtos = estado.produtos.map((p) => {
    if (p.codigo === codigo && p.nome !== nome) return { ...p, codigo: undefined };
    return p.nome === nome ? { ...p, codigo } : p;
  });
  return { ...estado, produtos };
}

export function desvincularCodigo(estado, nome) {
  const produtos = estado.produtos.map((p) => {
    if (p.nome !== nome) return p;
    const { codigo, ...resto } = p;
    return resto;
  });
  return { ...estado, produtos };
}

export function juntarProdutos(estado, origem, destino) {
  const de = estado.produtos.find((p) => p.nome === origem);
  if (!de || origem === destino || !estado.produtos.some((p) => p.nome === destino)) return estado;
  const produtos = estado.produtos
    .filter((p) => p.nome !== origem)
    .map((p) => {
      if (p.nome !== destino) return p;
      const codigo = p.codigo ?? de.codigo;
      return { ...p, precos: [...de.precos, ...p.precos], ...(codigo && { codigo }) };
    });
  const listas = estado.listas.map((l) => ({
    ...l,
    itens: l.itens.map((i) => (i.nome === origem ? { ...i, nome: destino } : i)),
  }));
  return { produtos, listas };
}

export function totalLista(lista) {
  const total = lista.itens.reduce((soma, i) => soma + i.preco * i.quantidade, 0);
  return Number(total.toFixed(2));
}

export function finalizarLista(estado, id, quando) {
  const lista = estado.listas.find((l) => l.id === id);
  if (!lista || lista.finalizadaEm || lista.itens.length === 0) return estado;
  const produtos = estado.produtos.map((p) => ({ ...p, precos: [...p.precos] }));
  for (const item of lista.itens) {
    const existente = produtos.find((p) => p.nome === item.nome);
    if (existente) {
      existente.precos.push(item.preco);
      if (item.codigo) existente.codigo = item.codigo;
    } else {
      produtos.push({ nome: item.nome, unidade: item.unidade, precos: [item.preco], codigo: item.codigo });
    }
  }
  const listas = estado.listas.map((l) => (l.id === id ? { ...l, finalizadaEm: quando } : l));
  return { produtos, listas };
}
