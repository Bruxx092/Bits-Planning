import { describe, expect, it, vi } from 'vitest';
import { chaveNoLinkMapa } from '../dominio/linksMapas';
import type { EstadoApp } from '../dominio/tipos';
import { calcularPathArestaGrafo } from './layoutGrafoMapa';
import {
  construirElementosGrafoMapa,
  TIPO_ARESTA_GRAFO,
  TIPO_NO_GRAFO,
} from './adaptadorGrafoMapa';

function criarEstadoExemploGrafo(): EstadoApp {
  return {
    versao: 1,
    mapaAtivoId: 'mapa-1',
    focosSemanais: {},
    tags: [{ id: 'tag-estudo', nome: 'Estudo', cor: 'indigo' }],
    configuracoes: {
      limiteDiarioTarefas: 5,
      animacoes: 'normal',
      tema: 'sistema',
    },
    mapas: [
      {
        id: 'mapa-1',
        titulo: 'Principal',
        descricao: null,
        cor: null,
        icone: null,
        criadoEm: '2026-12-01T10:00:00.000Z',
        atualizadoEm: '2026-12-01T10:00:00.000Z',
        objetivos: [
          {
            id: 'meta-1',
            titulo: 'Carreira Tech',
            paiId: null,
            bloqueadoPorIds: [],
            prioridade: 'alta',
            cor: 'indigo',
            tagIds: ['tag-estudo'],
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-31',
            diasAtivos: [1, 2, 3, 4, 5],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-1',
            titulo: 'Arquitetura',
            paiId: 'meta-1',
            bloqueadoPorIds: [],
            prioridade: 'media',
            cor: null,
            tagIds: [],
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: 'Capítulo',
            primeiraUnidade: 1,
            ultimaUnidade: 2,
            tarefasPorUnidade: 1,
            prazo: '2026-12-30',
            diasAtivos: [1, 2, 3, 4, 5],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
          {
            id: 'obj-2',
            titulo: 'Portfólio',
            paiId: null,
            bloqueadoPorIds: ['obj-1'],
            prioridade: 'media',
            cor: 'esmeralda',
            tagIds: [],
            recompensa: null,
            link: null,
            iconeDataUrl: null,
            nomeUnidade: null,
            primeiraUnidade: null,
            ultimaUnidade: null,
            tarefasPorUnidade: 1,
            prazo: '2026-12-31',
            diasAtivos: [1, 2, 3, 4, 5],
            status: 'ativo',
            criadoEm: '2026-12-01T10:00:00.000Z',
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            objetivoId: 'obj-1',
            bloqueadaPorIds: [],
            unidade: 1,
            parte: 1,
            titulo: 'Ler capítulo 1',
            dataPlanejada: '2026-12-20',
            prioridade: 'media',
            tagIds: [],
            link: null,
            iconeDataUrl: null,
            status: 'feita',
            concluidaEm: '2026-12-20T12:00:00.000Z',
          },
          {
            id: 'tar-2',
            objetivoId: 'obj-1',
            bloqueadaPorIds: ['tar-1'],
            unidade: 2,
            parte: 1,
            titulo: 'Ler capítulo 2',
            dataPlanejada: '2026-12-25',
            prioridade: 'alta',
            tagIds: ['tag-estudo'],
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
          {
            id: 'tar-3',
            objetivoId: 'obj-2',
            bloqueadaPorIds: ['tar-2'],
            unidade: null,
            parte: null,
            titulo: 'Publicar estudo de caso',
            dataPlanejada: '2026-12-29',
            prioridade: 'media',
            tagIds: [],
            link: null,
            iconeDataUrl: null,
            status: 'pendente',
            concluidaEm: null,
          },
        ],
        linksMapas: [
          {
            id: 'lnk-1',
            mapaDestinoId: 'mapa-2',
            objetivoId: 'obj-1',
            rotulo: 'Submapa de Estudos',
          },
        ],
        mapa: {
          posicoes: {
            'obj:meta-1': { x: 100, y: 200 },
          },
          recolhidos: [],
        },
        conquistas: [],
      },
      {
        id: 'mapa-2',
        titulo: 'Estudos Avançados',
        descricao: 'Anotações e projetos',
        cor: 'violeta',
        icone: 'estudos',
        criadoEm: '2026-12-01T10:00:00.000Z',
        atualizadoEm: '2026-12-01T10:00:00.000Z',
        objetivos: [],
        tarefas: [],
        linksMapas: [],
        mapa: { posicoes: {} },
        conquistas: [],
      },
    ],
  };
}

describe('construirElementosGrafoMapa', () => {
  it('constrói nós de Meta, Objetivo, Tarefa e LinkMapa com hierarquia, bloqueios e respeita recolhimento', () => {
    const estado = criarEstadoExemploGrafo();
    const { nodes, edges } = construirElementosGrafoMapa({
      estado,
      hoje: '2026-12-28',
      nosSelecionados: new Set(),
      aoSelecionarNo: vi.fn(),
    });

    expect(nodes).toHaveLength(7);
    expect(nodes.every((no) => no.type === TIPO_NO_GRAFO)).toBe(true);

    const noMeta = nodes.find((n) => n.id === 'obj:meta-1');
    const noObj = nodes.find((n) => n.id === 'obj:obj-1');
    const noTar1 = nodes.find((n) => n.id === 'tar:tar-1');
    const noTar2 = nodes.find((n) => n.id === 'tar:tar-2');
    const noTar3 = nodes.find((n) => n.id === 'tar:tar-3');
    const noLink = nodes.find((n) => n.id === chaveNoLinkMapa('lnk-1'));

    expect(noMeta?.data.tipoItem).toBe('meta');
    expect(noMeta?.data.raioVisual).toBeGreaterThan(noObj?.data.raioVisual ?? 0);
    expect(noObj?.data.tipoItem).toBe('objetivo');
    expect(noObj?.data.corEfetiva).toBe('indigo'); // herda da Meta
    expect(noObj?.data.percentual).toBe(50);

    expect(noTar1?.data.tipoItem).toBe('tarefa');
    expect(noTar1?.data.concluido).toBe(true);
    expect(noTar2?.data.atrasado).toBe(true);
    expect(noTar2?.data.bloqueado).toBe(false); // tar-1 já concluída
    expect(noTar3?.data.bloqueado).toBe(true); // tar-2 pendente
    expect(noTar3?.data.diametroAlvo).toBeGreaterThanOrEqual(44);

    expect(noLink?.data.tipoItem).toBe('linkMapa');
    expect(noLink?.data.titulo).toBe('Submapa de Estudos');
    expect(noLink?.data.corEfetiva).toBe('violeta');

    const arestaLink = edges.find(
      (e) => e.target === chaveNoLinkMapa('lnk-1'),
    );
    expect(arestaLink?.style?.stroke).toContain('--cat-violeta-icon');

    // Arestas: 1 obj->obj, 3 obj->tar, 1 obj->link, 1 dep obj, 2 dep tar = 8
    expect(edges).toHaveLength(8);
    expect(edges.every((aresta) => aresta.type === TIPO_ARESTA_GRAFO)).toBe(true);
    expect(
      edges.filter((aresta) => aresta.data?.tipoRelacao === 'hierarquia'),
    ).toHaveLength(5);
    expect(
      edges.filter((aresta) => aresta.data?.tipoRelacao === 'dependencia'),
    ).toHaveLength(3);

    // Quando obj-1 está recolhido, suas tarefas e link ficam ocultos e o nó expõe contagem oculta
    const comRecolhido: EstadoApp = {
      ...estado,
      mapas: [
        {
          ...estado.mapas[0],
          mapa: { ...estado.mapas[0].mapa, recolhidos: ['obj-1'] },
        },
        estado.mapas[1],
      ],
    };
    const recolhidoRes = construirElementosGrafoMapa({
      estado: comRecolhido,
      hoje: '2026-12-28',
      nosSelecionados: new Set(),
      aoSelecionarNo: vi.fn(),
    });
    expect(recolhidoRes.nodes).toHaveLength(4);
    const objRecolhido = recolhidoRes.nodes.find((n) => n.id === 'obj:obj-1');
    expect(objRecolhido?.data.recolhido).toBe(true);
    expect(objRecolhido?.data.quantidadeSubarvoreOculta).toBe(3);
  });

  it('destaca vizinhança direta (hierarquia e bloqueios) e esmaece demais nós e arestas ao selecionar um nó', () => {
    const estado = criarEstadoExemploGrafo();
    const { nodes, edges } = construirElementosGrafoMapa({
      estado,
      hoje: '2026-12-28',
      nosSelecionados: new Set(['tar:tar-2']),
      aoSelecionarNo: vi.fn(),
    });

    const porId = new Map(nodes.map((n) => [n.id, n]));

    // tar-2 conecta com: obj-1 (hierarquia), tar-1 (pré-requisito) e tar-3 (dependente)
    expect(porId.get('tar:tar-2')?.data.selecionado).toBe(true);
    expect(porId.get('tar:tar-2')?.data.esmaecido).toBe(false);
    expect(porId.get('obj:obj-1')?.data.emFocoVizinhanca).toBe(true);
    expect(porId.get('obj:obj-1')?.data.esmaecido).toBe(false);
    expect(porId.get('tar:tar-1')?.data.emFocoVizinhanca).toBe(true);
    expect(porId.get('tar:tar-3')?.data.emFocoVizinhanca).toBe(true);

    // Nós fora da vizinhança direta ficam esmaecidos
    expect(porId.get('obj:meta-1')?.data.esmaecido).toBe(true);
    expect(porId.get('obj:obj-2')?.data.esmaecido).toBe(true);
    expect(porId.get(chaveNoLinkMapa('lnk-1'))?.data.esmaecido).toBe(true);

    const arestasEmFoco = edges.filter((e) => e.data?.emFoco);
    expect(arestasEmFoco.map((e) => e.id).sort()).toEqual([
      'aresta:obj:obj-1->tar:tar-2',
      'dep:tar:tar-1->tar:tar-2',
      'dep:tar:tar-2->tar:tar-3',
    ]);
  });

  it('aplica filtro de tags quando não há seleção e respeita posições manuais sem mutar EstadoApp', () => {
    const estado = criarEstadoExemploGrafo();
    const copiaPosicoesAntes = structuredClone(estado.mapas[0].mapa.posicoes);

    const { nodes } = construirElementosGrafoMapa({
      estado,
      hoje: '2026-12-28',
      posicoesManuais: { 'obj:meta-1': { x: 420, y: -150 } },
      nosSelecionados: new Set(),
      filtroTagIds: ['tag-estudo'],
      aoSelecionarNo: vi.fn(),
    });

    const meta = nodes.find((n) => n.id === 'obj:meta-1');
    const obj2 = nodes.find((n) => n.id === 'obj:obj-2');
    const tar2 = nodes.find((n) => n.id === 'tar:tar-2');

    expect(meta?.position).toEqual({ x: 420, y: -150 });
    expect(meta?.data.correspondeFiltro).toBe(true);
    expect(meta?.data.esmaecido).toBe(false);
    expect(tar2?.data.correspondeFiltro).toBe(true);
    expect(tar2?.data.esmaecido).toBe(false);
    expect(obj2?.data.esmaecido).toBe(true);

    // EstadoApp original permanece intacto
    expect(estado.mapas[0].mapa.posicoes).toEqual(copiaPosicoesAntes);
  });

  it('mantém 100% consistente em objetivo concluído sem tarefas e anuncia prioridade alta no ariaLabel', () => {
    const estado = criarEstadoExemploGrafo();
    const mapaComConcluido: EstadoApp = {
      ...estado,
      mapas: [
        {
          ...estado.mapas[0],
          objetivos: [
            {
              ...estado.mapas[0].objetivos[2],
              id: 'obj-vazio-concluido',
              titulo: 'Marco concluído',
              status: 'concluido',
              bloqueadoPorIds: [],
            },
            estado.mapas[0].objetivos[0],
          ],
          tarefas: [estado.mapas[0].tarefas[1]],
          linksMapas: [],
        },
        estado.mapas[1],
      ],
    };

    const { nodes } = construirElementosGrafoMapa({
      estado: mapaComConcluido,
      hoje: '2026-12-28',
      nosSelecionados: new Set(),
      aoSelecionarNo: vi.fn(),
    });

    const concluido = nodes.find((n) => n.id === 'obj:obj-vazio-concluido');
    expect(concluido?.data.percentual).toBe(100);
    expect(concluido?.data.subtitulo).toBe('100%');
    expect(concluido?.data.ariaLabel).toContain('100%');
    expect(concluido?.data.ariaLabel).toContain('Concluído');

    const tarefaAlta = nodes.find((n) => n.id === 'tar:tar-2');
    expect(tarefaAlta?.data.ariaLabel).toContain('Prioridade alta');
  });
});

describe('calcularPathArestaGrafo', () => {
  it('gera linha reta recortada nas bordas para hierarquia e curva quadrática para dependência', () => {
    const reta = calcularPathArestaGrafo({
      sourceX: 0,
      sourceY: 0,
      targetX: 200,
      targetY: 0,
      tipoRelacao: 'hierarquia',
      raioOrigem: 24,
      raioDestino: 14,
    });
    expect(reta).toBe('M 28 0 L 182 0');

    const curva = calcularPathArestaGrafo({
      sourceX: 0,
      sourceY: 0,
      targetX: 200,
      targetY: 0,
      tipoRelacao: 'dependencia',
      raioOrigem: 14,
      raioDestino: 14,
      curvatura: 40,
    });
    expect(curva).toMatch(/^M [-\d.]+ [-\d.]+ Q 100 40 [-\d.]+ [-\d.]+$/);

    expect(
      calcularPathArestaGrafo({
        sourceX: 10,
        sourceY: 10,
        targetX: 10,
        targetY: 10,
        tipoRelacao: 'hierarquia',
        raioOrigem: 14,
        raioDestino: 14,
      }),
    ).toBeNull();
  });
});
