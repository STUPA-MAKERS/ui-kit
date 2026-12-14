import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PageFrame } from '@stupa-makers/ui-kit';
import { provideRouter } from '@angular/router';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { runAxe } from '../../../testing/a11y';
import { fullConfig } from '../../../testing/framework';
import { provideFramework } from './framework';
import { FrameworkPublicHeaderComponent } from './framework-public-header.component';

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
