import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BarraNavegacao } from './componentes/BarraNavegacao';
import { AppProvider } from './estado/AppContext';
import { Ajustes } from './paginas/Ajustes';
import { Hoje } from './paginas/Hoje';
import { Mapa } from './paginas/Mapa';

export function App() {
  return (
    <AppProvider>
      <HashRouter>
        <div className="flex h-full flex-col overflow-hidden bg-canvas text-text">
          <BarraNavegacao />
          <Routes>
            <Route path="/" element={<Mapa />} />
            <Route path="/hoje" element={<Hoje />} />
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </HashRouter>
    </AppProvider>
  );
}
