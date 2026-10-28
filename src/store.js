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
  return { produtos: [...porNome.values()], carrinho: [] };
}

export function carregar(storage, compras) {
  try {
    const estado = JSON.parse(storage.getItem(CHAVE));
    if (Array.isArray(estado?.produtos) && Array.isArray(estado?.carrinho)) return estado;
  } catch {
    // JSON corrompido: cai nos dados iniciais
  }
  return estadoInicial(compras);
}

export function salvar(storage, estado) {
  storage.setItem(CHAVE, JSON.stringify(estado));
}

export function adicionarAoCarrinho(estado, item) {
  const carrinho = estado.carrinho.filter((i) => i.nome !== item.nome);
  return { ...estado, carrinho: [...carrinho, item] };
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

export function removerDoCarrinho(estado, nome) {
  return { ...estado, carrinho: estado.carrinho.filter((i) => i.nome !== nome) };
}

export function totalCarrinho(estado) {
  const total = estado.carrinho.reduce((soma, i) => soma + i.preco * i.quantidade, 0);
  return Number(total.toFixed(2));
}

export function finalizarCompra(estado) {
  if (estado.carrinho.length === 0) return estado;
  const produtos = estado.produtos.map((p) => ({ ...p, precos: [...p.precos] }));
  for (const item of estado.carrinho) {
    const existente = produtos.find((p) => p.nome === item.nome);
    if (existente) {
      existente.precos.push(item.preco);
      if (item.codigo) existente.codigo = item.codigo;
    } else {
      produtos.push({ nome: item.nome, unidade: item.unidade, precos: [item.preco], codigo: item.codigo });
    }
  }
  return { produtos, carrinho: [] };
}
