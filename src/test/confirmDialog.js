import { act } from 'react';

// jsdom no implementa showModal. Como en el navegador, el `close` llega después de
// cerrar y no en el momento.
export function stubDialog() {
  HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function close() {
    if (!this.open) return;
    this.removeAttribute('open');
    queueMicrotask(() => this.dispatchEvent(new Event('close')));
  };
}

const openDialogs = () => [...document.querySelectorAll('body > dialog[open]')];

// Lo que preguntan los ConfirmDialog abiertos: [] si no hay ninguno.
export function questions() {
  return openDialogs().map((dialog) =>
    ['h2', 'p'].map((selector) => dialog.querySelector(selector).textContent).join('. '));
}

export async function answer(label) {
  const button = openDialogs().flatMap((dialog) => [...dialog.querySelectorAll('button')]).find((el) => el.textContent === label);
  if (!button) throw new Error(`No hay un diálogo abierto con "${label}"`);
  await act(async () => button.click());
}
