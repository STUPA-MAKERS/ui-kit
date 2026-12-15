import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PageFrame } from '@stupa-makers/ui-kit';
import { provideRouter } from '@angular/router';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { runAxe } from '../../../testing/a11y';
import { fullConfig } from '../../../testing/framework';
import { provideFramework } from './framework';
import { FrameworkPublicHeaderComponent, shortSegments } from './framework-public-header.component';

async function setUp() {
  const action = jest.fn();
  const config = {
    ...fullConfig(),
    reportBarrier: signal('https://forms.example.org/barriere'),
    publicHead: { actions: signal([{ key: 'signIn', label: 'Anmelden' }]) },
  };
  const view = await render(FrameworkPublicHeaderComponent, {
    providers: [provideRouter([]), provideFramework(config)],
    on: { action },
  });
  return { view, action };
}

// (spec 002260)
describe('FrameworkPublicHeaderComponent', () => {
  it('shows the menus, the language and the actions of the config', async () => {
    const { action } = await setUp();
    expect(screen.getByRole('button', { name: 'Barrierefreiheit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hilfe' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }));
    expect(action).toHaveBeenCalledWith('signIn');
  });

  it('shows the crumbs of the screen after the logo as a path, the last one current (spec 003492)', async () => {
    const { view } = await setUp();
    TestBed.inject(PageFrame).crumbs.set([
      { label: 'Start', link: { commands: ['/'] } },
      { label: 'Öffentliche Protokolle' },
    ]);
    view.detectChanges();
    const path = screen.getByRole('group', { name: 'Pfad' });
    expect(path.classList).toContain('btn-grp--path');
    expect(screen.getByRole('link', { name: 'Start' })).toHaveAttribute('href', '/');
    expect(screen.getByText('Öffentliche Protokolle').closest('a')).toHaveAttribute('aria-current', 'page');
    TestBed.inject(PageFrame).crumbs.set([]);
  });

  /** 003492: the middle segments from the second on get short first, the first one last. */
  it('shortens the segments before the current one in order', () => {
    expect([...shortSegments(4, 0)]).toEqual([]);
    expect([...shortSegments(4, 1)]).toEqual([1]);
    expect([...shortSegments(4, 2)]).toEqual([1, 2]);
    expect([...shortSegments(4, 3)]).toEqual([1, 2, 0]);
    expect([...shortSegments(4, 9)]).toEqual([1, 2, 0]);
    expect([...shortSegments(1, 1)]).toEqual([]);
    expect([...shortSegments(0, -1)]).toEqual([]);
  });

  /** 003492: on a phone the path shortens until it fits; a short segment keeps its name for a screen reader. */
  it('shows "…" for a segment that does not fit on a phone', async () => {
    const media = window.matchMedia;
    window.matchMedia = jest.fn((q: string) => ({
      matches: q.includes('max-width'), media: q, onchange: null,
      addEventListener: jest.fn(), removeEventListener: jest.fn(), addListener: jest.fn(), removeListener: jest.fn(), dispatchEvent: jest.fn(),
    })) as unknown as typeof window.matchMedia;
    const sw = jest.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('pub__crumbs') && this.querySelectorAll('[aria-hidden="true"]').length < 2 ? 500 : 0;
    });
    const cw = jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
    try {
      const { view } = await setUp();
      TestBed.inject(PageFrame).crumbs.set([
        { label: 'Start', link: { commands: ['/'] } },
        { label: 'Öffentliche Protokolle', link: { commands: ['/protocols'] } },
        { label: 'Studierendenparlament' },
      ]);
      view.detectChanges();
      await view.fixture.whenStable();
      view.detectChanges();
      expect(screen.getByRole('link', { name: 'Öffentliche Protokolle' })).toContainHTML('pub__more');
      expect(screen.getByRole('link', { name: 'Start' })).toContainHTML('pub__more');
      expect(screen.getByText('Studierendenparlament').closest('a')).toHaveAttribute('aria-current', 'page');
      window.dispatchEvent(new Event('resize'));
      TestBed.inject(PageFrame).crumbs.set([]);
    } finally {
      sw.mockRestore();
      cw.mockRestore();
      window.matchMedia = media;
    }
  });

  it('shows the menu Info between Hilfe and the actions (spec 003491)', async () => {
    await setUp();
    const help = screen.getByRole('button', { name: 'Hilfe' });
    const info = screen.getByRole('button', { name: 'Info' });
    const signIn = screen.getByRole('button', { name: 'Anmelden' });
    expect(help.compareDocumentPosition(info) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(info.compareDocumentPosition(signIn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  // (spec 000493)
  it('has no axe violations', async () => {
    const { view } = await setUp();
    expect(await runAxe(view.container)).toHaveNoViolations();
  });
});
