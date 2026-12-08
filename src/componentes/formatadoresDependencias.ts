export interface ItemBloqueadorExibicao {
  readonly id: string;
  readonly titulo: string;
}

export function formatarTextoBloqueadores(
  bloqueadores: readonly ItemBloqueadorExibicao[],
  genero: 'f' | 'm' = 'f',
  maxItens = 2,
): string {
  const prefixo = genero === 'm' ? 'Bloqueado por:' : 'Bloqueada por:';
  if (bloqueadores.length === 0) {
    return '';
  }

  const nomes = bloqueadores.slice(0, maxItens).map((item) => item.titulo);
  const extras = bloqueadores.length - nomes.length;
  const lista =
    extras > 0 ? `${nomes.join(', ')} e +${extras}` : nomes.join(', ');
  return `${prefixo} ${lista}`;
}
