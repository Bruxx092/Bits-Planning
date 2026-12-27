import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import {
  HashRouter,
  matchPath,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  ehCampoEditavel,
  identificarAtalhoHistorico,
} from './componentes/atalhosTeclado';
import { AvisoHistorico } from './componentes/AvisoHistorico';
import { BarraNavegacao } from './componentes/BarraNavegacao';
import { EstadoSemMapa } from './componentes/EstadoSemMapa';
import { FaixaModoExemplo } from './componentes/FaixaModoExemplo';
import {
  PainelComoUsar,
  type RotaGuiaComoUsar,
} from './componentes/PainelComoUsar';
import { ROTA_MENU_INICIAL, rotaMapa } from './componentes/rotasMapa';
import { ID_MAPA_EXEMPLO } from './dominio/exemplo';
import { obterMapaPorId } from './dominio/mapas';
import { AppProvider } from './estado/AppContext';
import { useAppEstado } from './estado/contexto';
import { Ajustes } from './paginas/Ajustes';
import { Hoje } from './paginas/Hoje';
import { Mapa } from './paginas/Mapa';
import { MenuInicial } from './paginas/MenuInicial';
import { Semana } from './paginas/Semana';

function AvisoArmazenamento() {
  const { erroArmazenamento, dispensarErroArmazenamento } = useAppEstado();
  if (!erroArmazenamento) {
    return null;
  }

  return (
    <div
      role="alert"
      className="flex shrink-0 items-center justify-between gap-3 border-b border-late-border bg-late-bg px-4 py-2 text-xs font-medium text-late-text sm:px-5"
    >
      <div className="flex min-w-0 items-center gap-2">
        <AlertTriangle
          size={15}
          strokeWidth={1.5}
          className="shrink-0 text-late-icon"
          aria-hidden="true"
        />
        <span className="min-w-0 break-words">{erroArmazenamento}</span>
      </div>
      <button
        type="button"
        onClick={dispensarErroArmazenamento}
        aria-label="Fechar aviso de armazenamento"
        className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-pill text-late-text transition-colors hover:bg-surface/60"
      >
        <X size={15} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  );
}

function RotaMapa({
  aoAbrirComoUsar,
  painelExternoAberto,
}: {
  readonly aoAbrirComoUsar: () => void;
  readonly painelExternoAberto: boolean;
}) {
  const { mapaId } = useParams<{ mapaId: string }>();
  const { estado, mapaAtivo, selecionarMapa } = useAppEstado();
  const mapaDaRota = obterMapaPorId(estado.mapas, mapaId);
  const mapaDaRotaId = mapaDaRota?.id ?? null;

  useEffect(() => {
    if (mapaDaRotaId !== null && estado.mapaAtivoId !== mapaDaRotaId) {
      selecionarMapa(mapaDaRotaId);
    }
  }, [estado.mapaAtivoId, mapaDaRotaId, selecionarMapa]);

  if (estado.mapas.length === 0) {
    return <EstadoSemMapa variante="sem-mapas" />;
  }

  if (!mapaDaRota) {
    return <EstadoSemMapa variante="nao-encontrado" mapaFallback={mapaAtivo} />;
  }

  if (mapaAtivo?.id !== mapaDaRota.id) {
    return <main className="min-h-0 flex-1 bg-canvas" />;
  }

  return (
    <Mapa
      key={mapaDaRota.id}
      aoAbrirComoUsar={aoAbrirComoUsar}
      painelExternoAberto={painelExternoAberto}
    />
  );
}

function RedirecionarMapaAtivo() {
  const { mapaAtivo } = useAppEstado();
  if (!mapaAtivo) {
    return <EstadoSemMapa variante="sem-mapas" />;
  }
  return <Navigate to={rotaMapa(mapaAtivo.id)} replace />;
}

function ConteudoApp() {
  const {
    estado,
    mapaAtivo,
    modoExemplo,
    versaoSessao,
    revisaoHistorico,
    podeDesfazer,
    podeRefazer,
    avisoHistorico,
    entrarModoExemplo,
    resetarModoExemplo,
    sairModoExemplo,
    selecionarMapa,
    desfazer,
    refazer,
    dispensarAvisoHistorico,
  } = useAppEstado();
  const navegar = useNavigate();
  const localizacao = useLocation();
  const [comoUsarAberto, setComoUsarAberto] = useState(false);
  const origemAntesExemploRef = useRef<string | null>(null);
  const revisaoAnteriorRef = useRef(revisaoHistorico);

  useEffect(() => {
    if (revisaoHistorico === revisaoAnteriorRef.current) {
      return;
    }
    revisaoAnteriorRef.current = revisaoHistorico;

    const correspondenciaMapa = matchPath('/mapa/:mapaId', localizacao.pathname);
    if (!correspondenciaMapa?.params.mapaId) {
      return;
    }

    const idRota = correspondenciaMapa.params.mapaId;
    if (!mapaAtivo || mapaAtivo.id !== idRota) {
      navegar(mapaAtivo ? rotaMapa(mapaAtivo.id) : ROTA_MENU_INICIAL, {
        replace: true,
      });
    }
  }, [
    localizacao.pathname,
    mapaAtivo,
    navegar,
    revisaoHistorico,
  ]);

  useEffect(() => {
    function aoTeclarHistorico(evento: KeyboardEvent) {
      const acao = identificarAtalhoHistorico(evento);
      if (!acao) {
        return;
      }

      if (
        ehCampoEditavel(evento.target) ||
        ehCampoEditavel(document.activeElement)
      ) {
        return;
      }

      evento.preventDefault();

      if (acao === 'desfazer') {
        if (podeDesfazer) {
          desfazer();
        }
        return;
      }

      if (podeRefazer) {
        refazer();
      }
    }

    window.addEventListener('keydown', aoTeclarHistorico, { capture: true });
    return () =>
      window.removeEventListener('keydown', aoTeclarHistorico, {
        capture: true,
      });
  }, [podeDesfazer, podeRefazer, desfazer, refazer]);

  const abrirComoUsar = useCallback(() => {
    setComoUsarAberto(true);
  }, []);

  const alternarComoUsar = useCallback(() => {
    setComoUsarAberto((atual) => !atual);
  }, []);

  const fecharComoUsar = useCallback(() => {
    setComoUsarAberto(false);
  }, []);

  const navegarPeloComoUsar = useCallback(
    (rota: RotaGuiaComoUsar) => {
      if (rota === '/mapa') {
        navegar(mapaAtivo ? rotaMapa(mapaAtivo.id) : '/mapa');
        return;
      }
      navegar(rota);
    },
    [mapaAtivo, navegar],
  );

  const aoEntrarModoExemplo = useCallback(() => {
    origemAntesExemploRef.current = `${localizacao.pathname}${localizacao.search}`;
    entrarModoExemplo();
    if (
      localizacao.pathname === ROTA_MENU_INICIAL ||
      localizacao.pathname.startsWith('/mapa')
    ) {
      navegar(rotaMapa(ID_MAPA_EXEMPLO));
    }
  }, [entrarModoExemplo, localizacao.pathname, localizacao.search, navegar]);

  const aoResetarModoExemplo = useCallback(() => {
    resetarModoExemplo();
    if (localizacao.pathname.startsWith('/mapa')) {
      navegar(rotaMapa(ID_MAPA_EXEMPLO), { replace: true });
    }
  }, [localizacao.pathname, navegar, resetarModoExemplo]);

  const aoSairModoExemplo = useCallback(() => {
    sairModoExemplo();
    if (localizacao.pathname.startsWith('/mapa')) {
      const origem = origemAntesExemploRef.current;
      origemAntesExemploRef.current = null;
      navegar(origem ?? ROTA_MENU_INICIAL, { replace: true });
    }
  }, [localizacao.pathname, navegar, sairModoExemplo]);

  const aoSelecionarMapaPelaBarra = useCallback(
    (mapaId: string) => {
      selecionarMapa(mapaId);
      if (localizacao.pathname.startsWith('/mapa')) {
        navegar(rotaMapa(mapaId));
      }
    },
    [localizacao.pathname, navegar, selecionarMapa],
  );

  const aoIrParaMenuInicial = useCallback(() => {
    navegar(ROTA_MENU_INICIAL);
  }, [navegar]);

  return (
    <div className="flex h-full flex-col overflow-clip bg-canvas text-text">
      <BarraNavegacao
        comoUsarAberto={comoUsarAberto}
        aoAlternarComoUsar={alternarComoUsar}
        podeDesfazer={podeDesfazer}
        podeRefazer={podeRefazer}
        aoDesfazer={desfazer}
        aoRefazer={refazer}
        mapas={estado.mapas}
        mapaAtivo={mapaAtivo}
        aoSelecionarMapa={aoSelecionarMapaPelaBarra}
        aoIrParaMenuInicial={aoIrParaMenuInicial}
      />
      {modoExemplo && (
        <FaixaModoExemplo
          aoResetar={aoResetarModoExemplo}
          aoSair={aoSairModoExemplo}
        />
      )}
      <AvisoArmazenamento />
      <div className="relative flex min-h-0 flex-1 flex-col overflow-clip">
        <Routes key={versaoSessao}>
          <Route
            path={ROTA_MENU_INICIAL}
            element={
              <MenuInicial
                aoAbrirComoUsar={abrirComoUsar}
                painelExternoAberto={comoUsarAberto}
              />
            }
          />
          <Route path="/mapa" element={<RedirecionarMapaAtivo />} />
          <Route
            path="/mapa/:mapaId"
            element={
              <RotaMapa
                aoAbrirComoUsar={abrirComoUsar}
                painelExternoAberto={comoUsarAberto}
              />
            }
          />
          <Route
            path="/semana"
            element={
              mapaAtivo ? (
                <Semana
                  key={mapaAtivo.id}
                  painelExternoAberto={comoUsarAberto}
                />
              ) : (
                <EstadoSemMapa variante="sem-mapas" />
              )
            }
          />
          <Route
            path="/hoje"
            element={
              mapaAtivo ? (
                <Hoje key={mapaAtivo.id} painelExternoAberto={comoUsarAberto} />
              ) : (
                <EstadoSemMapa variante="sem-mapas" />
              )
            }
          />
          <Route path="/ajustes" element={<Ajustes />} />
          <Route path="*" element={<Navigate to={ROTA_MENU_INICIAL} replace />} />
        </Routes>

        <AvisoHistorico
          aviso={avisoHistorico}
          preferenciaAnimacoes={estado.configuracoes.animacoes}
          aoDispensar={dispensarAvisoHistorico}
        />

        {comoUsarAberto && (
          <PainelComoUsar
            modoExemplo={modoExemplo}
            preferenciaAnimacoes={estado.configuracoes.animacoes}
            aoEntrarModoExemplo={aoEntrarModoExemplo}
            aoResetarModoExemplo={aoResetarModoExemplo}
            aoSairModoExemplo={aoSairModoExemplo}
            aoNavegarPara={navegarPeloComoUsar}
            aoFechar={fecharComoUsar}
          />
        )}
      </div>
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <HashRouter>
        <ConteudoApp />
      </HashRouter>
    </AppProvider>
  );
}
