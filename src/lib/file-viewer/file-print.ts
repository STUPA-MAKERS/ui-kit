import type { FileViewerKind } from './file-viewer.types';

/** pdf.js in Firefox fires `load` before it has drawn the pages. */
const PDF_SETTLE_MS = 300;

interface PrintFrame {
  readonly el: HTMLIFrameElement;
  readonly url: string | null;
}

/** The frame of the last print. It stays until the next print or `releasePrintFrame`. */
const held = new Map<'frame', PrintFrame>();

const HIDDEN =
  'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';

/**
 * Prints the shown file of the viewer, only the file and not the page (spec 003408).
 *
 * The preview of a file is sandboxed (app spec 001083), so the page cannot call `print()`
 * in the frame of the viewer. The print uses a copy of its own:
 *
 * - A PDF is fetched, checked for the `%PDF-` header and put into a `Blob` whose type is
 *   always `application/pdf`, so the browser never sniffs it as HTML. The blob opens in a
 *   hidden frame of the page and the frame prints. The app must allow `frame-src blob:`.
 * - An image goes as an `<img>` into a hidden empty frame, which prints it fitted to the page.
 *
 * The frame is not `display: none`, because Firefox and Safari print nothing then. Safari
 * prints a blob PDF in a frame unreliably, so it opens the file in a new tab instead, where
 * the browser prints it. Any failure falls back to the new tab too.
 */
export async function printFile(url: string, kind: FileViewerKind): Promise<void> {
  if (kind === 'other') return;
  if (isSafari()) {
    openInTab(url);
    return;
  }
  try {
    if (kind === 'pdf') await printPdf(url);
    else await printImage(url);
  } catch {
    openInTab(url);
  }
}

/** Removes the frame of the last print, for example when the viewer closes. */
export function releasePrintFrame(): void {
  const frame = held.get('frame');
  if (!frame) return;
  frame.el.remove();
  if (frame.url) URL.revokeObjectURL(frame.url);
  // eslint-disable-next-line functional/immutable-data -- the one print frame of the page is DOM state
  held.delete('frame');
}

async function printPdf(url: string): Promise<void> {
  const response = await fetch(url, { credentials: 'same-origin' });
  if (!response.ok) throw new Error(`print: ${response.status}`);
  const bytes = await response.arrayBuffer();
  const head = new TextDecoder('ascii').decode(bytes.slice(0, 1024));
  if (!head.includes('%PDF-')) throw new Error('print: not a PDF');
  const blobUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const el = newFrame(blobUrl);
  await loaded(el, () => {
    el.setAttribute('src', blobUrl);
  });
  await new Promise((resolve) => setTimeout(resolve, PDF_SETTLE_MS));
  printFrame(el);
}

async function printImage(url: string): Promise<void> {
  const el = newFrame(null);
  await loaded(el, () => {
    el.setAttribute('src', 'about:blank');
  });
  const doc = el.contentDocument;
  if (!doc) throw new Error('print: no frame document');
  const img = doc.createElement('img');
  img.setAttribute('src', url);
  // Style attributes, no <style> element: the style-src of the app allows them.
  doc.documentElement.setAttribute('style', 'margin:0;height:100%');
  doc.body.setAttribute(
    'style',
    'margin:0;height:100%;display:flex;align-items:center;justify-content:center',
  );
  img.setAttribute('style', 'max-width:100%;max-height:100vh;object-fit:contain');
  doc.body.append(img);
  await img.decode();
  printFrame(el);
}

function newFrame(url: string | null): HTMLIFrameElement {
  releasePrintFrame();
  const el = document.createElement('iframe');
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('tabindex', '-1');
  el.setAttribute('style', HIDDEN);
  // eslint-disable-next-line functional/immutable-data -- the one print frame of the page is DOM state
  held.set('frame', { el, url });
  return el;
}

/** Appends the frame, starts its load and waits for it. */
function loaded(el: HTMLIFrameElement, start: () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    el.addEventListener('load', () => resolve(), { once: true });
    el.addEventListener('error', () => reject(new Error('print: frame error')), { once: true });
    start();
    document.body.append(el);
  });
}

function printFrame(el: HTMLIFrameElement): void {
  const win = el.contentWindow;
  if (!win) throw new Error('print: no frame window');
  win.focus();
  win.print();
}

function openInTab(url: string): void {
  window.open(url, '_blank', 'noopener');
}

function isSafari(): boolean {
  const ua = navigator.userAgent;
  return /Safari\//.test(ua) && !/(Chrome|Chromium|CriOS|FxiOS|Edg|OPR|Android)\//.test(ua);
}
