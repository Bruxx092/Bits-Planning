import { describe, expect, it } from 'vitest';
import {
  ehCampoEditavel,
  identificarAtalhoHistorico,
} from './atalhosTeclado';

function eventoTecla(
  opcoes: KeyboardEventInit & { readonly key: string },
): KeyboardEvent {
  return new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...opcoes,
  });
}

describe('atalhosTeclado (#69)', () => {
  it('identifica Ctrl+Z / Cmd+Z como desfazer e Ctrl+Y / Ctrl+Shift+Z / Cmd+Shift+Z como refazer', () => {
    expect(
      identificarAtalhoHistorico(eventoTecla({ key: 'z', ctrlKey: true })),
    ).toBe('desfazer');
    expect(
      identificarAtalhoHistorico(eventoTecla({ key: 'Z', metaKey: true })),
    ).toBe('desfazer');

    expect(
      identificarAtalhoHistorico(eventoTecla({ key: 'y', ctrlKey: true })),
    ).toBe('refazer');
    expect(
      identificarAtalhoHistorico(eventoTecla({ key: 'Y', metaKey: true })),
    ).toBeNull();
    expect(
      identificarAtalhoHistorico(
        eventoTecla({ key: 'z', ctrlKey: true, shiftKey: true }),
      ),
    ).toBe('refazer');
    expect(
      identificarAtalhoHistorico(
        eventoTecla({ key: 'Z', metaKey: true, shiftKey: true }),
      ),
    ).toBe('refazer');
  });

  it('ignora combinações sem modificador, com Alt (AltGr), com defaultPrevented ou teclas diferentes', () => {
    expect(identificarAtalhoHistorico(eventoTecla({ key: 'z' }))).toBeNull();
    expect(
      identificarAtalhoHistorico(
        eventoTecla({ key: 'z', ctrlKey: true, altKey: true }),
      ),
    ).toBeNull();
    expect(
      identificarAtalhoHistorico(
        eventoTecla({ key: 'y', ctrlKey: true, shiftKey: true }),
      ),
    ).toBeNull();
    expect(
      identificarAtalhoHistorico(eventoTecla({ key: 'x', ctrlKey: true })),
    ).toBeNull();

    const prevenido = eventoTecla({ key: 'z', ctrlKey: true });
    prevenido.preventDefault();
    expect(identificarAtalhoHistorico(prevenido)).toBeNull();
  });

  it('reconhece input, textarea, select e contentEditable como campos editáveis e ignora botões e links', () => {
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const select = document.createElement('select');
    const editavel = document.createElement('div');
    editavel.setAttribute('contenteditable', 'true');
    const filhoEditavel = document.createElement('span');
    editavel.appendChild(filhoEditavel);

    const botao = document.createElement('button');
    const link = document.createElement('a');
    const radio = document.createElement('input');
    radio.type = 'radio';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    const inputNumerico = document.createElement('input');
    inputNumerico.type = 'number';

    expect(ehCampoEditavel(input)).toBe(true);
    expect(ehCampoEditavel(inputNumerico)).toBe(true);
    expect(ehCampoEditavel(textarea)).toBe(true);
    expect(ehCampoEditavel(select)).toBe(true);
    expect(ehCampoEditavel(editavel)).toBe(true);
    expect(ehCampoEditavel(filhoEditavel)).toBe(true);

    expect(ehCampoEditavel(radio)).toBe(false);
    expect(ehCampoEditavel(checkbox)).toBe(false);
    expect(ehCampoEditavel(botao)).toBe(false);
    expect(ehCampoEditavel(link)).toBe(false);
    expect(ehCampoEditavel(null)).toBe(false);
  });
});
