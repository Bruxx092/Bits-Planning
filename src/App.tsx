import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom';
import {
  ehCampoEditavel,
  identificarAtalhoHistorico,
} from './componentes/atalhosTeclado';
import { AvisoHistorico } from './componentes/AvisoHistorico';
import { BarraNavegacao } from './componentes/BarraNavegacao';
import { FaixaModoExemplo } from './componentes/FaixaModoExemplo';
import {
  PainelComoUsar,
  type RotaGuiaComoUsar,
} from './componentes/PainelComoUsar';
import { AppProvider } from './estado/AppContext';
import { useAppEstado } from './estado/contexto';
import { Ajustes } from './paginas/Ajustes';
import { Hoje } from './paginas/Hoje';
import { Mapa } from './paginas/Mapa';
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

function ConteudoApp() {
  const {
    estado,
    modoExemplo,
    versaoSessao,
    podeDesfazer,
    podeRefazer,
    avisoHistorico,
    entrarModoExemplo,
    resetarModoExemplo,
    sairModoExemplo,
    desfazer,
    refazer,
    dispensarAvisoHistorico,
  } = useAppEstado();
  const navegar = useNavigate();
  const [comoUsarAberto, setComoUsarAberto] = useState(false);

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
      navegar(rota);
    },
    [navegar],
  );

  return (
    <div className="flex h-full flex-col overflow-hidden bg-canvas text-text">
      <BarraNavegacao
        comoUsarAberto={comoUsarAberto}
        aoAlternarComoUsar={alternarComoUsar}
        podeDesfazer={podeDesfazer}
        podeRefazer={podeRefazer}
        aoDesfazer={desfazer}
        aoRefazer={refazer}
      />
      {modoExemplo && (
        <FaixaModoExemplo
          aoResetar={resetarModoExemplo}
          aoSair={sairModoExemplo}
        />
      )}
      <AvisoArmazenamento />
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <Routes key={versaoSessao}>
          <Route
            path="/"
            element={
              <Mapa
                aoAbrirComoUsar={abrirComoUsar}
                painelExternoAberto={comoUsarAberto}
              />
            }
          />
          <Route
            path="/semana"
            element={<Semana painelExternoAberto={comoUsarAberto} />}
          />
          <Route
            path="/hoje"
            element={<Hoje painelExternoAberto={comoUsarAberto} />}
          />
          <Route path="/ajustes" element={<Ajustes />} />
          <Route path="*" element={<Navigate to="/" replace />} />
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
            aoEntrarModoExemplo={entrarModoExemplo}
            aoResetarModoExemplo={resetarModoExemplo}
            aoSairModoExemplo={sairModoExemplo}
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
