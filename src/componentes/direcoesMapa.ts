import type { DirecaoLayoutMapa } from '../dominio/tipos';

export const OPCOES_DIRECAO_LAYOUT: readonly {
  readonly valor: DirecaoLayoutMapa;
  readonly rotulo: string;
}[] = [
  { valor: 'direita', rotulo: 'Direita' },
  { valor: 'abaixo', rotulo: 'Abaixo' },
  { valor: 'esquerda', rotulo: 'Esquerda' },
  { valor: 'acima', rotulo: 'Acima' },
  { valor: 'grade', rotulo: 'Grade' },
];

export function rotuloDirecaoLayout(direcao: DirecaoLayoutMapa): string {
  return (
    OPCOES_DIRECAO_LAYOUT.find((item) => item.valor === direcao)?.rotulo ??
    direcao
  );
}
