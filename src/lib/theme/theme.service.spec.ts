import { TestBed } from '@angular/core/testing';
import { provideUiKit } from '../intl/intl';
import { UI_KIT_THEME_DEFAULTS } from './theme.config';
import { ThemeService } from './theme.service';
import { DisplaySettingsService } from '../display/display-settings.service';

const KEY = UI_KIT_THEME_DEFAULTS.storageKey;
const THEME_COLOR = UI_KIT_THEME_DEFAULTS.background;
const original = window.matchMedia;

describe('ThemeService', () => {
  let matchesMock: boolean;
  let changeHandler: ((e: MediaQueryListEvent) => void) | null;

  beforeEach(() => {
    localStorage.clear();
    matchesMock = false;
    changeHandler = null;
    (window.matchMedia as unknown) = jest.fn().mockImplementation((query: string) => ({
      matches: matchesMock,
      media: query,
      addEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => (changeHandler = cb),
      removeEventListener: () => {},
    }));
    document.documentElement.removeAttribute('data-theme');
  });

  afterAll(() => {
    window.matchMedia = original;
  });

  function service(): ThemeService {
    return TestBed.configureTestingModule({}).inject(ThemeService);
  }

  it('defaults to system preference and resolves to light when OS is light', () => {
    const svc = service();
    svc.init();
    expect(svc.preference()).toBe('system');
    expect(svc.resolved()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('shows the dark theme while very high contrast is on and keeps the preference (spec 000606)', () => {
    localStorage.setItem(KEY, 'light');
    const svc = service();
    svc.init();
    const display = TestBed.inject(DisplaySettingsService);
    display.set('veryHigh', true);
    TestBed.tick();
    expect(svc.resolved()).toBe('dark');
    expect(svc.locked()).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(svc.preference()).toBe('light');
    display.set('veryHigh', false);
    TestBed.tick();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('follows the OS when in system mode', () => {
    const svc = service();
    svc.init();
    changeHandler?.({ matches: true } as MediaQueryListEvent);
    expect(svc.resolved()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  /** An OS change does not override the page default. */
  it('gives a page default to the system mode while the page shows, without persisting it', () => {
    const svc = service();
    svc.init();
    svc.setPageDefault('dark');
    expect(svc.resolved()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(KEY)).toBeNull();
    changeHandler?.({ matches: false } as MediaQueryListEvent);
    expect(svc.resolved()).toBe('dark');
    svc.setPageDefault(null);
    expect(svc.resolved()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('keeps an explicit choice over a page default', () => {
    localStorage.setItem(KEY, 'light');
    const svc = service();
    svc.init();
    svc.setPageDefault('dark');
    expect(svc.resolved()).toBe('light');
  });

  it('toggles to an explicit theme and persists it', () => {
    const svc = service();
    svc.init();
    svc.toggle();
    expect(svc.resolved()).toBe('dark');
    expect(svc.preference()).toBe('dark');
    expect(localStorage.getItem(KEY)).toBe('dark');
  });

  it('restores a persisted explicit preference over the OS setting', () => {
    localStorage.setItem(KEY, 'dark');
    matchesMock = false;
    const svc = service();
    svc.init();
    expect(svc.resolved()).toBe('dark');
  });

  it('toggles from dark back to light', () => {
    const svc = service();
    svc.init();
    svc.setPreference('dark');
    svc.toggle();
    expect(svc.resolved()).toBe('light');
    expect(svc.preference()).toBe('light');
  });

  /**
   * The OS flips to dark. The preference stays the explicit 'light', so the resolved theme stays
   * light. The apply step calls setAttribute, and it must not run for this OS change.
   */
  it('does not re-apply on OS change when an explicit preference is set', () => {
    const svc = service();
    svc.init();
    svc.setPreference('light');
    const applySpy = jest.spyOn(document.documentElement, 'setAttribute');
    changeHandler?.({ matches: true } as MediaQueryListEvent);
    expect(svc.resolved()).toBe('light');
    expect(applySpy).not.toHaveBeenCalled();
    applySpy.mockRestore();
  });

  it('ignores corrupt stored values and falls back to system', () => {
    localStorage.setItem(KEY, 'banana');
    const svc = service();
    expect(svc.preference()).toBe('system');
  });

  it('falls back to system when localStorage reads throw', () => {
    const getItem = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const svc = service();
    expect(svc.preference()).toBe('system');
    getItem.mockRestore();
  });

  it('swallows localStorage write failures when persisting', () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const svc = service();
    svc.init();
    expect(() => svc.setPreference('dark')).not.toThrow();
    expect(svc.preference()).toBe('dark');
    setItem.mockRestore();
  });

  describe('theme-color meta tags', () => {
    let metas: HTMLMetaElement[];

    beforeEach(() => {
      metas = ['(prefers-color-scheme: light)', '(prefers-color-scheme: dark)'].map((media) => {
        const meta = document.createElement('meta');
        meta.setAttribute('name', 'theme-color');
        meta.setAttribute('media', media);
        meta.setAttribute('content', '#000000');
        document.head.appendChild(meta);
        return meta;
      });
    });

    afterEach(() => metas.forEach((m) => m.remove()));

    it('colours the browser bars with the page background of the theme in effect', () => {
      const svc = service();
      svc.init();
      expect(metas.map((m) => m.getAttribute('content'))).toEqual([THEME_COLOR.light, THEME_COLOR.light]);
      svc.setPreference('dark');
      expect(metas.map((m) => m.getAttribute('content'))).toEqual([THEME_COLOR.dark, THEME_COLOR.dark]);
    });

    it('colours the bars black while very high contrast is on, in every theme (spec 000411)', () => {
      const svc = service();
      svc.init();
      svc.setPreference('light');
      const display = TestBed.inject(DisplaySettingsService);
      display.set('veryHigh', true);
      TestBed.tick();
      expect(metas.map((m) => m.getAttribute('content'))).toEqual(['#000000', '#000000']);
      display.set('veryHigh', false);
      TestBed.tick();
      expect(metas.map((m) => m.getAttribute('content'))).toEqual([THEME_COLOR.light, THEME_COLOR.light]);
    });

    it('uses the background tokens of the design system by default', () => {
      expect(THEME_COLOR).toEqual({ light: '#f6f7f5', dark: '#101211' });
    });

    it('takes the background of the app config', () => {
      const svc = TestBed.configureTestingModule({
        providers: [provideUiKit({ theme: { background: { light: '#ffffff', dark: '#000000' } } })],
      }).inject(ThemeService);
      svc.init();
      svc.setPreference('dark');
      expect(metas.map((m) => m.getAttribute('content'))).toEqual(['#000000', '#000000']);
    });
  });

  describe('manifest link', () => {
    let link: HTMLLinkElement;

    beforeEach(() => {
      link = document.createElement('link');
      link.setAttribute('rel', 'manifest');
      link.setAttribute('href', 'manifest.webmanifest');
      document.head.appendChild(link);
    });

    afterEach(() => link.remove());

    it('links the manifest whose bar colours match the theme in effect', () => {
      const svc = service();
      svc.init();
      expect(link.getAttribute('href')).toBe('manifest.webmanifest');
      svc.setPreference('dark');
      expect(link.getAttribute('href')).toBe('manifest.webmanifest?scheme=dark');
      svc.setPreference('light');
      expect(link.getAttribute('href')).toBe('manifest.webmanifest');
    });

    it('links the black manifest while very high contrast is on (spec 000411)', () => {
      const svc = service();
      svc.init();
      const display = TestBed.inject(DisplaySettingsService);
      display.set('veryHigh', true);
      TestBed.tick();
      expect(link.getAttribute('href')).toBe('manifest.webmanifest?scheme=contrast');
      display.set('veryHigh', false);
      TestBed.tick();
      expect(link.getAttribute('href')).toBe('manifest.webmanifest');
    });

    it('links the manifests of the app config', () => {
      const svc = TestBed.configureTestingModule({
        providers: [
          provideUiKit({
            theme: { manifest: { light: 'manifest.webmanifest', dark: 'manifest-dark.webmanifest' } },
          }),
        ],
      }).inject(ThemeService);
      svc.init();
      svc.setPreference('dark');
      expect(link.getAttribute('href')).toBe('manifest-dark.webmanifest');
    });

    it('leaves the manifest link alone when the config has no manifest', () => {
      const svc = TestBed.configureTestingModule({
        providers: [provideUiKit({ theme: { manifest: null } })],
      }).inject(ThemeService);
      svc.init();
      svc.setPreference('dark');
      expect(link.getAttribute('href')).toBe('manifest.webmanifest');
    });
  });

  describe('storage key', () => {
    it('reads and writes the preference under the key of the app config', () => {
      localStorage.setItem('hb.theme', 'dark');
      const svc = TestBed.configureTestingModule({
        providers: [provideUiKit({ theme: { storageKey: 'hb.theme' } })],
      }).inject(ThemeService);
      svc.init();
      expect(svc.resolved()).toBe('dark');
      svc.setPreference('light');
      expect(localStorage.getItem('hb.theme')).toBe('light');
      expect(localStorage.getItem(KEY)).toBeNull();
    });
  });
});
