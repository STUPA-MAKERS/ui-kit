import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { DisplaySettingsService, type Action } from '@stupa-makers/ui-kit';

import { ShellMenuComponent, type ShellMenuKind } from './shell-menu.component';
import { runAxe } from '../../../testing/a11y';

async function setUp(menu: ShellMenuKind, items: readonly Action[] = [], reportBarrier = '') {
  const action = jest.fn();
  const view = await render(ShellMenuComponent, {
    inputs: {
      variant: 'sheet',
      menu,
      items,
      statementLink: { commands: ['/a11y'] },
      reportBarrier,
    },
    on: { action },
    providers: [provideRouter([{ path: '**', children: [] }])],
  });
  return { view, action };
}

// (spec 002264)
describe('ShellMenuComponent', () => {
  afterEach(() => localStorage.clear());

  it('opens a statement on another site in a new tab (002798)', async () => {
    await render(ShellMenuComponent, {
      inputs: {
        variant: 'sheet',
        menu: 'a11y',
        statementLink: 'https://example.org/barrierefreiheit',
      },
      providers: [provideRouter([])],
    });
    const link = screen.getByRole('link', { name: /Barrierefreiheit/ });
    expect(link.getAttribute('href')).toBe('https://example.org/barrierefreiheit');
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('shows the display switches and the statement link in the a11y menu', async () => {
    await setUp('a11y');
    for (const name of [
      'Dunkles Design',
      'Weniger Bewegung',
      'Weniger Transparenz',
      'Mehr Kontrast',
      'Hoher Kontrast',
    ]) {
      expect(screen.getByRole('switch', { name })).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: 'Erklärung zur Barrierefreiheit' })).toHaveAttribute(
      'href',
      '/a11y',
    );
  });

  it('sets a display choice and offers the reset only while a choice exists', async () => {
    await setUp('a11y');
    const display = TestBed.inject(DisplaySettingsService);
    expect(screen.queryByRole('button', { name: 'Systemeinstellungen verwenden' })).toBeNull();
    await userEvent.click(screen.getByRole('switch', { name: 'Weniger Bewegung' }));
    expect(display.hasChoice()).toBe(true);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Systemeinstellungen verwenden' }),
    );
    expect(display.hasChoice()).toBe(false);
  });

  it('shows the help items: a link with its address and a button that emits its key', async () => {
    const { action } = await setUp('help', [
      { key: 'wiki', label: 'Handbuch im Wiki', href: 'https://wiki.example.org/x' },
      { key: 'report', label: 'Problem melden' },
    ]);
    expect(screen.getByText('wiki.example.org/x')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Problem melden' }));
    expect(action).toHaveBeenCalledWith('report');
  });

  // (spec 002292)
  it('links "Barriere melden" to its address, an http(s) address in a new tab', async () => {
    await setUp('a11y', [], 'https://forms.example.org/barriere');
    const link = screen.getByRole('link', { name: 'Barriere melden' });
    expect(link.getAttribute('href')).toBe('https://forms.example.org/barriere');
    expect(link.getAttribute('target')).toBe('_blank');
  });

  it('opens a mailto: address of "Barriere melden" in the same tab', async () => {
    await setUp('a11y', [], 'mailto:barriere@example.org');
    const link = screen.getByRole('link', { name: 'Barriere melden' });
    expect(link.getAttribute('href')).toBe('mailto:barriere@example.org');
    expect(link.getAttribute('target')).toBeNull();
  });

  it('hides "Barriere melden" without an address', async () => {
    await setUp('a11y');
    expect(screen.queryByRole('link', { name: 'Barriere melden' })).toBeNull();
  });

  // (spec 000493)
  it('has no axe violations in the a11y menu', async () => {
    const { view } = await setUp('a11y', [], true);
    expect(await runAxe(view.container)).toHaveNoViolations();
  });

  it('has no axe violations in the help menu', async () => {
    const { view } = await setUp('help', [{ key: 'report', label: 'Problem melden' }]);
    expect(await runAxe(view.container)).toHaveNoViolations();
  });
});
