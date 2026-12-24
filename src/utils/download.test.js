// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { downloadFile } from './download';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('descarga el archivo con su nombre y libera la URL temporal', () => {
  vi.useFakeTimers();
  URL.createObjectURL = vi.fn(() => 'blob:ficticio');
  URL.revokeObjectURL = vi.fn();
  let clicked;
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
    clicked = { href: this.href, download: this.download };
  });

  downloadFile({ blob: new Blob(['%PDF']), fileName: 'plan.pdf' });

  expect(clicked).toEqual({ href: 'blob:ficticio', download: 'plan.pdf' });
  expect(document.querySelector('a')).toBeNull();
  vi.runAllTimers();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:ficticio');
});
