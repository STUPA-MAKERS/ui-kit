import { printFile, releasePrintFrame } from './file-print';

const CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

function setUa(ua: string): void {
  Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true });
}

function answer(text: string): void {
  const bytes = new TextEncoder().encode(text).buffer;
  global.fetch = jest.fn(() =>
    Promise.resolve({ ok: true, status: 200, arrayBuffer: () => Promise.resolve(bytes) }),
  ) as unknown as typeof fetch;
}

/** Fires `load` on every print frame the code appends. */
function autoLoad(): MutationObserver {
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      r.addedNodes.forEach((n) => {
        if (n instanceof HTMLIFrameElement) setTimeout(() => n.dispatchEvent(new Event('load')));
      });
    }
  });
  observer.observe(document.body, { childList: true });
  return observer;
}

describe('printFile (003408)', () => {
  let open: jest.SpyInstance;
  let observer: MutationObserver;

  beforeEach(() => {
    setUa(CHROME);
    open = jest.spyOn(window, 'open').mockReturnValue(null);
    URL.createObjectURL = jest.fn(() => 'blob:http://localhost/print');
    URL.revokeObjectURL = jest.fn();
    observer = autoLoad();
  });

  afterEach(() => {
    observer.disconnect();
    releasePrintFrame();
    open.mockRestore();
  });

  it('prints a PDF from a blob that is always typed application/pdf, in a hidden frame', async () => {
    answer('%PDF-1.7\n...');
    const print = jest.fn();
    const proto = HTMLIFrameElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, 'contentWindow')!;
    Object.defineProperty(proto, 'contentWindow', {
      configurable: true,
      get: () => ({ focus: jest.fn(), print }),
    });
    try {
      await printFile('/api/attachments/2/download?inline=true', 'pdf');
    } finally {
      Object.defineProperty(proto, 'contentWindow', desc);
    }
    const blob = (URL.createObjectURL as jest.Mock).mock.calls[0][0] as Blob;
    expect(blob.type).toBe('application/pdf');
    const frame = document.querySelector('iframe') as HTMLIFrameElement;
    expect(frame.getAttribute('src')).toBe('blob:http://localhost/print');
    expect(frame.style.display).not.toBe('none');
    expect(frame.style.opacity).toBe('0');
    expect(print).toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    releasePrintFrame();
    expect(document.querySelector('iframe')).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/print');
  });

  it('opens the file in a new tab when the answer is no PDF', async () => {
    answer('<html><script>alert(1)</script>');
    await printFile('/x.pdf', 'pdf');
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(open).toHaveBeenCalledWith('/x.pdf', '_blank', 'noopener');
  });

  it('opens the file in a new tab in Safari', async () => {
    setUa(SAFARI);
    global.fetch = jest.fn();
    await printFile('/x.pdf', 'pdf');
    expect(global.fetch).not.toHaveBeenCalled();
    expect(open).toHaveBeenCalledWith('/x.pdf', '_blank', 'noopener');
  });

  it('does nothing for a file without preview', async () => {
    global.fetch = jest.fn();
    await printFile('/x.xlsx', 'other');
    expect(global.fetch).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });
});
