import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('renderiza a rota inicial do Mapa com HashRouter', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /Bits Planning/i }),
    ).toBeTruthy();
    expect(screen.getByRole('main')).toBeTruthy();
  });

  it('disponibiliza ResizeObserver no ambiente de testes jsdom', () => {
    expect(typeof globalThis.ResizeObserver).toBe('function');

    const observer = new globalThis.ResizeObserver(() => {});
    expect(() => {
      observer.observe(document.body);
      observer.unobserve(document.body);
      observer.disconnect();
    }).not.toThrow();
  });

  it('exibe aviso dispensável sem quebrar o app quando o armazenamento local falha por cota (#37)', async () => {
    const user = userEvent.setup();
    const setItemSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('QuotaExceededError');
      });

    try {
      render(<App />);
      await user.click(screen.getByRole('button', { name: /Nova tarefa/i }));

      const alerta = await screen.findByRole('alert');
      expect(alerta.textContent).toMatch(/Não foi possível salvar no navegador/i);

      await user.click(
        screen.getByRole('button', { name: /Fechar aviso de armazenamento/i }),
      );
      expect(screen.queryByText(/Não foi possível salvar no navegador/i)).toBeNull();
    } finally {
      setItemSpy.mockRestore();
    }
  });
});
