import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render, screen } from '@testing-library/angular';
import { runAxe } from '../../../testing/a11y';
import { FormHeadComponent } from './form-head.component';

// Spec 001890, 003290 and 003291: one head for every form in place of a detail.
describe('FormHeadComponent', () => {
  it('shows the icon, the title, the subtitle and the X in a button group', async () => {
    const cancel = jest.fn();
    const { container } = await render(
      `<app-form-head icon="swap" heading="Buchung anlegen" subtitle="Kultur" headingId="t" (cancel)="cancel()" />`,
      { imports: [FormHeadComponent], componentProperties: { cancel } },
    );
    expect(screen.getByRole('heading', { level: 2, name: /Buchung anlegen/ }).id).toBe('t');
    expect(screen.getByText('Kultur')).toBeTruthy();
    expect(container.querySelector('[data-icon="swap"]')).toBeTruthy();
    const x = screen.getByRole('button', { name: 'Abbrechen' });
    expect(x.closest('app-button-group')).toBeTruthy();
    expect(x.querySelector('[data-icon="x"]')).toBeTruthy();
    fireEvent.click(x);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(await runAxe(container)).toHaveNoViolations();
  });

  it('has no X when docked or not closable, and keeps the title for screen readers', async () => {
    const { container, rerender } = await render(
      `<app-form-head heading="Antrag bearbeiten" [docked]="docked" [closable]="closable" />`,
      { imports: [FormHeadComponent], componentProperties: { docked: true, closable: true } },
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.querySelector('app-form-head')!.classList).toContain('form-head--docked');
    expect(screen.getByRole('heading', { name: 'Antrag bearbeiten' })).toBeTruthy();
    await rerender({ componentProperties: { docked: false, closable: false } });
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('puts the icon in the corner, 12px before the title, and the X glyph at the same inset', () => {
    const scss = readFileSync(join(__dirname, 'form-head.component.scss'), 'utf8');
    expect(scss).toContain('--fh-side: var(--form-head-side, calc((60px - 18px) / 2));');
    expect(scss).toContain('gap: var(--space-3);');
    expect(scss).toContain('min-height: 60px;');
    expect(scss).toContain(
      'padding-inline: var(--fh-side) max(0px, calc(var(--fh-side) - (var(--control-height) - 18px) / 2));',
    );
    expect(scss).toContain('border-bottom: var(--border-width) solid var(--color-border);');
    const group = readFileSync(join(__dirname, '../../styles/button-group.scss'), 'utf8');
    expect(group).toMatch(/\.form-head \.btn-grp\.btn-grp \.btn--icon \{\s*width: var\(--control-height\);/);
  });
});
