import { useCallback, useState } from 'react';
import { AlertTriangle, Compass, LogOut, RotateCcw, X } from 'lucide-react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BarraNavegacao } from './componentes/BarraNavegacao';
import { PainelComoUsar } from './componentes/PainelComoUsar';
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

function FaixaModoExemplo() {
  const { modoExemplo, resetarModoExemplo, sairModoExemplo } = useAppEstado();
  if (!modoExemplo) {
    return null;
  }

  return (
    <section
      aria-label="Modo exemplo"
      className="flex shrink-0 flex-col gap-2 border-b-[length:var(--hairline)] border-border bg-fill-subtle px-4 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-text">
        <Compass
          size={15}
          strokeWidth={1.5}
          className="shrink-0 text-text-2"
          aria-hidden="true"
        />
        <span className="min-w-0 break-words">
          Modo exemplo ativo — seus dados reais estão preservados
        </span>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={resetarModoExemplo}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill border-[length:var(--hairline)] border-border bg-surface px-3.5 text-xs font-medium text-text transition-colors hover:bg-canvas"
        >
          <RotateCcw size={14} strokeWidth={1.5} aria-hidden="true" />
          Resetar exemplo
        </button>
        <button
          type="button"
          onClick={sairModoExemplo}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill bg-btn-primary-bg px-3.5 text-xs font-medium text-btn-primary-text transition-opacity hover:opacity-90"
        >
          <LogOut size={14} strokeWidth={1.5} aria-hidden="true" />
          Sair do exemplo
        </button>
      </div>
    </section>
  );
}

function ConteudoApp() {
  const {
    modoExemplo,
    versaoSessao,
    entrarModoExemplo,
    resetarModoExemplo,
    sairModoExemplo,
  } = useAppEstado();
  const [comoUsarAberto, setComoUsarAberto] = useState(false);

  const abrirComoUsar = useCallback(() => {
    setComoUsarAberto(true);
  }, []);

  const alternarComoUsar = useCallback(() => {
    setComoUsarAberto((atual) => !atual);
  }, []);

  const fecharComoUsar = useCallback(() => {
    setComoUsarAberto(false);
  }, []);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-canvas text-text">
      <BarraNavegacao
        comoUsarAberto={comoUsarAberto}
        aoAlternarComoUsar={alternarComoUsar}
      />
      <FaixaModoExemplo />
      <AvisoArmazenamento />
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <Routes key={versaoSessao}>
          <Route path="/" element={<Mapa aoAbrirComoUsar={abrirComoUsar} />} />
          <Route path="/semana" element={<Semana />} />
          <Route path="/hoje" element={<Hoje />} />
          <Route path="/ajustes" element={<Ajustes />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>

        {comoUsarAberto && (
          <PainelComoUsar
            modoExemplo={modoExemplo}
            aoEntrarModoExemplo={entrarModoExemplo}
            aoResetarModoExemplo={resetarModoExemplo}
            aoSairModoExemplo={sairModoExemplo}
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
