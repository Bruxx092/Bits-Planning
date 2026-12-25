export type AcaoAtalhoHistorico = 'desfazer' | 'refazer';

const TIPOS_INPUT_NAO_EDITAVEIS = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);

export function ehCampoEditavel(alvo: EventTarget | null): boolean {
  if (!(alvo instanceof HTMLElement)) {
    return false;
  }

  if (alvo instanceof HTMLInputElement) {
    return !TIPOS_INPUT_NAO_EDITAVEIS.has(alvo.type.toLowerCase());
  }

  const tag = alvo.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }

  if (alvo.isContentEditable) {
    return true;
  }

  const atributoEditavel = alvo.getAttribute('contenteditable');
  if (atributoEditavel === '' || atributoEditavel === 'true') {
    return true;
  }

  return (
    alvo.closest('[contenteditable=""], [contenteditable="true"]') !== null
  );
}

export function identificarAtalhoHistorico(
  evento: KeyboardEvent,
): AcaoAtalhoHistorico | null {
  if (evento.defaultPrevented || evento.isComposing || evento.altKey) {
    return null;
  }

  if (!evento.ctrlKey && !evento.metaKey) {
    return null;
  }

  const tecla = evento.key.toLowerCase();
  if (tecla === 'z') {
    return evento.shiftKey ? 'refazer' : 'desfazer';
  }

  if (tecla === 'y' && evento.ctrlKey && !evento.metaKey && !evento.shiftKey) {
    return 'refazer';
  }

  return null;
}
