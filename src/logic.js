const arredondar = (valor, casas) => Number(valor.toFixed(casas));

export function parsePreco(texto) {
  const valor = Number(String(texto).trim().replace(',', '.'));
  return Number.isFinite(valor) && valor > 0 ? valor : null;
}

export function precoUnitario(total, quantidade) {
  return arredondar(total / quantidade, 2);
}

export function normalizar(texto) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export function buscar(produtos, consulta, limite = 8) {
  const pedacos = normalizar(consulta).split(/\s+/).filter(Boolean);
  if (pedacos.length === 0) return [];
  const frase = ` ${pedacos.join(' ')}`;
  return produtos
    .map((produto) => ({ produto, nome: normalizar(produto.nome) }))
    .filter(({ nome }) => {
      const palavras = nome.split(/[^a-z0-9]+/);
      return pedacos.every((pedaco) => palavras.some((palavra) => palavra.startsWith(pedaco)));
    })
    .sort((a, b) => Number(!` ${a.nome}`.includes(frase)) - Number(!` ${b.nome}`.includes(frase)))
    .slice(0, limite)
    .map(({ produto }) => produto);
}

export function estatisticas(precos) {
  if (precos.length === 0) return null;
  const soma = precos.reduce((acc, preco) => acc + preco, 0);
  return {
    ultima: precos[precos.length - 1],
    media: arredondar(soma / precos.length, 2),
    minimo: Math.min(...precos),
  };
}

export function comparar(atual, ultima) {
  if (ultima === null) return { status: 'novo', pct: null };
  const diferenca = atual - ultima;
  if (Math.abs(diferenca) < 0.005) return { status: 'igual', pct: 0 };
  return {
    status: diferenca > 0 ? 'mais-caro' : 'mais-barato',
    pct: arredondar((diferenca / ultima) * 100, 1),
  };
}

export function formatarPct(pct) {
  const texto = String(pct).replace('.', ',');
  return pct > 0 ? `+${texto}%` : `${texto}%`;
}

export function formatarPreco(valor) {
  return `R$ ${valor.toFixed(2).replace('.', ',')}`;
}

export function normalizarCodigo(texto) {
  const digitos = String(texto).replace(/\D/g, '');
  return digitos.length === 14 && digitos.startsWith('0') ? digitos.slice(1) : digitos;
}

export function lerEtiqueta(texto) {
  const codigo = normalizarCodigo(texto);
  if (codigo.length !== 13 || !codigo.startsWith('2')) return { codigo, preco: null };
  const centavos = Number(codigo.slice(7, 12));
  return { codigo: codigo.slice(0, 7), preco: centavos > 0 ? centavos / 100 : null };
}

const FILTROS = {
  todos: () => true,
  'com-codigo': (p) => Boolean(p.codigo),
  'sem-codigo': (p) => !p.codigo,
  kg: (p) => p.unidade === 'kg',
};

export function filtrarProdutos(produtos, consulta, filtro) {
  const base = consulta.trim()
    ? buscar(produtos, consulta, Infinity)
    : [...produtos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return base.filter(FILTROS[filtro]);
}
