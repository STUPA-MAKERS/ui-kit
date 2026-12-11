import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { MEDIA, UnsavedChanges, type FormDef } from '@stupa-makers/ui-kit';

import { runAxe } from '../../../testing/a11y';
import { matchOnly } from '../../../testing/media';
import { FORM_DEF } from '../../../testing/screens';
import type { FormValue } from '../form/form.component';
import {
  FormScreenComponent,
  type FormScreenAction,
  type FormScreenDiscard,
} from './form-screen.component';

const DEF: FormDef = {
  sections: [
    { key: 's', fields: [{ key: 'title', kind: 'text', label: 'Titel', required: true }] },
  ],
};

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
  imports: [FormScreenComponent],
  template: `
    <div [style.width.px]="width()">
      <app-form-screen
        [head]="{ title: 'Buchung anlegen' }"
        icon="swap"
        subtitle="Kultur"
        [form]="def()"
        [value]="value()"
        [errors]="errors()"
        [submit]="{ label: 'Buchung anlegen', busy: busy() }"
        [discard]="discard()"
        [action]="action()"
        (valueChange)="value.set($event)"
        (submit)="onSubmit($event)"
        (discard)="onDiscard()"
        (cancel)="onCancel()"
        (action)="onAction()"
      />
    </div>
  `,
})
class Host {
  readonly def = input<FormDef>(DEF);
  readonly width = input(800);
  readonly discard = input<FormScreenDiscard | null>(null);
  readonly action = input<FormScreenAction | null>(null);
  readonly value = signal<FormValue>({});
  readonly errors = signal<Record<string, string>>({});
  readonly busy = signal(false);
  onSubmit = jest.fn();
  onDiscard = jest.fn(() => this.value.set({ title: '' }));
  onCancel = jest.fn();
  onAction = jest.fn();
}

async function setup(
  inputs: Partial<{
    def: FormDef;
    width: number;
    discard: FormScreenDiscard;
    action: FormScreenAction;
  }> = {},
) {
  const view = await render(Host, { inputs });
  return { view, host: view.fixture.componentInstance };
}

describe('FormScreenComponent', () => {
  it('shows the head bar of 001890: icon, title, subtitle and Abbrechen', async () => {
    await setup();
    expect(screen.getByRole('heading', { level: 1, name: /Buchung anlegen/ })).toBeTruthy();
    expect(screen.getByText('Kultur')).toBeTruthy();
    expect(document.querySelector('[data-icon="swap"]')).toBeTruthy();
    const close = screen.getByRole('button', { name: 'Abbrechen' });
    expect(close.querySelector('[data-icon="x"]')).toBeTruthy();
    expect(close.textContent?.trim()).toBe('');
  });

  it('shows Speichern only while there are changes and submits a valid form', async () => {
    const { host } = await setup();
    expect(screen.queryByRole('button', { name: /Buchung anlegen/ })).toBeNull();
    await userEvent.type(screen.getByLabelText(/Titel/), 'Miete');
    await userEvent.click(await screen.findByRole('button', { name: /Buchung anlegen/ }));
    expect(host.onSubmit).toHaveBeenCalledWith({ title: 'Miete' });
  });

  it('(spec 002242) shows the action as a FAB before Speichern, also without changes', async () => {
    const { host } = await setup({ action: { label: 'Drucken', icon: 'printer' } });
    const print = screen.getByRole('button', { name: /Drucken/ });
    expect(print.closest('app-fab')?.classList.contains('fab--neutral')).toBe(true);
    expect(screen.queryByRole('button', { name: /Buchung anlegen/ })).toBeNull();
    await userEvent.click(print);
    expect(host.onAction).toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/Titel/), 'Miete');
    const fabs = Array.from(document.querySelectorAll('app-fab')).map((f) => f.textContent?.trim());
    expect(fabs).toEqual(['Drucken', 'Buchung anlegen']);
  });

  it('(spec 002242) shows only the icon of the action beside Speichern on a phone', async () => {
    const restore = matchOnly(MEDIA.phone);
    try {
      await setup({ action: { label: 'Drucken', icon: 'printer' } });
      expect(screen.getByRole('button', { name: /Drucken/ }).textContent).toContain('Drucken');
      await userEvent.type(screen.getByLabelText(/Titel/), 'Miete');
      expect(screen.getByRole('button', { name: 'Drucken' }).textContent?.trim()).toBe('');
    } finally {
      restore();
    }
  });

  it('does not submit an invalid form and shows its errors', async () => {
    const { host } = await setup();
    const title = screen.getByLabelText(/Titel/);
    await userEvent.type(title, 'x');
    await userEvent.clear(title);
    await userEvent.click(await screen.findByRole('button', { name: /Buchung anlegen/ }));
    expect(host.onSubmit).not.toHaveBeenCalled();
    expect(await screen.findByText('Bitte ausfüllen.')).toBeTruthy();
  });

  it('takes the value as saved when busy ends without server errors', async () => {
    const { host, view } = await setup();
    await userEvent.type(screen.getByLabelText(/Titel/), 'Miete');
    await userEvent.click(await screen.findByRole('button', { name: /Buchung anlegen/ }));
    host.busy.set(true);
    view.fixture.detectChanges();
    host.busy.set(false);
    view.fixture.detectChanges();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Buchung anlegen/ })).toBeNull(),
    );
  });

  it('offers Verwerfen instead of Abbrechen on a page without a way out', async () => {
    const { host } = await setup({ discard: { label: 'Verwerfen' } });
    expect(screen.queryByRole('button', { name: 'Verwerfen' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Abbrechen' })).toBeNull();
    await userEvent.type(screen.getByLabelText(/Titel/), 'Miete');
    await userEvent.click(await screen.findByRole('button', { name: 'Verwerfen' }));
    expect(host.onDiscard).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Verwerfen' })).toBeNull());
  });

  it('asks before Abbrechen leaves changes, and stays on "Abbrechen" in the question', async () => {
    const { host } = await setup();
    await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(host.onCancel).toHaveBeenCalledTimes(1);

    await userEvent.type(screen.getByLabelText(/Titel/), 'Miete');
    await userEvent.click(screen.getAllByRole('button', { name: 'Abbrechen' })[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Änderungen verwerfen?' });
    expect(dialog).toBeTruthy();
    await userEvent.click(screen.getAllByRole('button', { name: 'Abbrechen' }).at(-1)!);
    expect(host.onCancel).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getAllByRole('button', { name: 'Abbrechen' })[0]);
    await userEvent.click(await screen.findByRole('button', { name: 'Verwerfen' }));
    await waitFor(() => expect(host.onCancel).toHaveBeenCalledTimes(2));
  });

  it('holds a place in UnsavedChanges while there are changes, so the route guard asks', async () => {
    await setup();
    const unsaved = TestBed.inject(UnsavedChanges);
    expect(unsaved.dirty()).toBe(false);
    await userEvent.type(screen.getByLabelText(/Titel/), 'Miete');
    await waitFor(() => expect(unsaved.dirty()).toBe(true));
  });

  it('shows the X and the title in a bar at the top on a phone, as "Antrag bearbeiten"', async () => {
    const restore = matchOnly(MEDIA.phone);
    try {
      const { host } = await setup();
      const bar = document.querySelector('app-list-detail-bar');
      expect(bar?.textContent).toContain('Buchung anlegen');
      expect(document.querySelector('.fs__head.form-head--docked')).toBeTruthy();
      expect(document.querySelector('app-form-screen.fs--framed')).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
      expect(host.onCancel).toHaveBeenCalledTimes(1);
    } finally {
      restore();
    }
  });

  it('is a sheet with round corners wider than a phone', async () => {
    await setup();
    expect(document.querySelector('app-form-screen.fs--framed')).toBeTruthy();
    expect(document.querySelector('app-list-detail-bar')).toBeNull();
  });

  it.each([360, 700, 1200])(
    'has no axe violations at %ipx with every field kind',
    async (width) => {
      const { view } = await setup({ def: FORM_DEF, width });
      expect(await runAxe(view.container)).toHaveNoViolations();
    },
  );
});
