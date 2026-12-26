// Lleva a una parte de la página y la enfoca, así el teclado y el lector de
// pantalla siguen desde ahí. No usa un ancla en la URL: sumaría un paso al
// "atrás" del navegador. El destino es enfocable solo mientras tiene el foco: si lo
// fuera siempre, un clic en cualquiera de sus textos lo marcaría.
export function goToPlace(id) {
  const target = document.getElementById(id);
  if (!target) return;
  target.tabIndex = -1;
  target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
  target.focus({ preventScroll: true });
  target.scrollIntoView?.({ block: 'start' });
}
