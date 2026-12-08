import type { DataLocal, DiaDaSemana } from './tipos';

export const TODOS_OS_DIAS: readonly DiaDaSemana[] = [0, 1, 2, 3, 4, 5, 6];

export function formatarDataLocal(data: Date): DataLocal {
  const ano = String(data.getFullYear()).padStart(4, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function ehDataLocalValida(texto: string): texto is DataLocal {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    return false;
  }

  const [ano, mes, dia] = texto.split('-').map(Number);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) {
    return false;
  }

  const data = new Date(ano, mes - 1, dia, 12);
  return (
    data.getFullYear() === ano &&
    data.getMonth() === mes - 1 &&
    data.getDate() === dia
  );
}

export function extrairDataLocal(texto: string): DataLocal | null {
  const limpo = texto.trim();
  if (ehDataLocalValida(limpo)) {
    return limpo;
  }

  const data = new Date(limpo);
  if (!Number.isNaN(data.getTime())) {
    return formatarDataLocal(data);
  }

  return null;
}

export function listarDatasNoIntervalo(
  inicio: DataLocal,
  fim: DataLocal,
): DataLocal[] {
  if (inicio > fim) {
    return [];
  }

  const [ano, mes, dia] = inicio.split('-').map(Number);
  const datas: DataLocal[] = [];

  for (let deslocamento = 0; ; deslocamento += 1) {
    const atual = formatarDataLocal(
      new Date(ano, mes - 1, dia + deslocamento, 12),
    );
    if (atual > fim) {
      break;
    }
    datas.push(atual);
  }

  return datas;
}

export function formatarDataExibicao(data: DataLocal): string {
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano}`;
}

export function diaDaSemanaLocal(data: DataLocal): DiaDaSemana {
  const [ano, mes, dia] = data.split('-').map(Number);
  return new Date(ano, mes - 1, dia, 12).getDay() as DiaDaSemana;
}

export function adicionarDiasLocal(data: DataLocal, dias: number): DataLocal {
  const [ano, mes, dia] = data.split('-').map(Number);
  return formatarDataLocal(new Date(ano, mes - 1, dia + dias, 12));
}
