import { AlertTriangle, X } from 'lucide-react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BarraNavegacao } from './componentes/BarraNavegacao';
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

export function App() {
  return (
    <AppProvider>
      <HashRouter>
        <div className="flex h-full flex-col overflow-hidden bg-canvas text-text">
          <BarraNavegacao />
          <AvisoArmazenamento />
          <Routes>
            <Route path="/" element={<Mapa />} />
            <Route path="/semana" element={<Semana />} />
            <Route path="/hoje" element={<Hoje />} />
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </HashRouter>
    </AppProvider>
  );
}
