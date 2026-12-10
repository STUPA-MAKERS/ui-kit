import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import { Subject, of, type Observable } from 'rxjs';
import { runAxe } from '../../../testing/a11y';
import type { LookupOption } from '../form/form.types';
import { LOOKUP_DELAY_MS, LookupComponent } from './lookup.component';

const HITS: readonly LookupOption[] = [
  { value: 'a', label: 'A-1 Lastenrad', detail: 'Antrag' },
  { value: 'b', label: 'A-2 Laptop' },
];

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: true,
  imports: [LookupComponent],
  template: `
    <app-lookup
      label="Antrag"
      emptyLabel="Nichts gefunden"
      clearLabel="Auswahl entfernen"
      icon="file"
      [search]="search"
      [error]="error()"
      [(value)]="value"
    />
  `,
})
class Host {
  readonly calls: string[] = [];
  readonly value = signal<LookupOption | null>(null);
  readonly error = signal('');
  answer: (q: string) => Observable<readonly LookupOption[]> = (q) => of(q === 'zz' ? [] : HITS);
  readonly search = (q: string): Observable<readonly LookupOption[]> => {
    this.calls.push(q);
    return this.answer(q);
  };
}

function type(input: HTMLInputElement, text: string): void {
  input.value = text;
  input.dispatchEvent(new Event('input'));
}

describe('LookupComponent', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('searches once, 250 ms after the last key', async () => {
    const view = await render(Host);
    const box = screen.getByRole('combobox', { name: 'Antrag' }) as HTMLInputElement;
    type(box, 'L');
    type(box, 'La');
    jest.advanceTimersByTime(LOOKUP_DELAY_MS - 10);
    expect(view.fixture.componentInstance.calls).toEqual([]);
    jest.advanceTimersByTime(10);
    view.fixture.detectChanges();
    expect(view.fixture.componentInstance.calls).toEqual(['La']);
    expect(screen.getByRole('option', { name: /A-1 Lastenrad/ })).toHaveTextContent('Antrag');
  });

  it('cancels the search of an older query', async () => {
    const view = await render(Host);
    const first = new Subject<readonly LookupOption[]>();
    const host = view.fixture.componentInstance;
    host.answer = (q) => (q === 'La' ? first : of([HITS[1]]));
    const box = screen.getByRole('combobox', { name: 'Antrag' }) as HTMLInputElement;
    type(box, 'La');
    jest.advanceTimersByTime(LOOKUP_DELAY_MS);
    view.fixture.detectChanges();
    expect(box).toHaveAttribute('aria-busy', 'true');
    type(box, 'Lap');
    jest.advanceTimersByTime(LOOKUP_DELAY_MS);
    first.next(HITS);
    view.fixture.detectChanges();
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option', { name: 'A-2 Laptop' })).toBeTruthy();
  });

  it('chooses with Enter and clears to null', async () => {
    const view = await render(Host);
    const box = screen.getByRole('combobox', { name: 'Antrag' }) as HTMLInputElement;
    type(box, 'La');
    jest.advanceTimersByTime(LOOKUP_DELAY_MS);
    view.fixture.detectChanges();
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    view.fixture.detectChanges();
    expect(view.fixture.componentInstance.value()).toEqual(HITS[0]);
    expect(screen.getByText('A-1 Lastenrad')).toBeTruthy();
    screen.getByRole('button', { name: 'Auswahl entfernen' }).click();
    view.fixture.detectChanges();
    expect(view.fixture.componentInstance.value()).toBeNull();
  });

  it('shows the empty text for a search without hits', async () => {
    const view = await render(Host);
    const box = screen.getByRole('combobox', { name: 'Antrag' }) as HTMLInputElement;
    type(box, 'zz');
    jest.advanceTimersByTime(LOOKUP_DELAY_MS);
    view.fixture.detectChanges();
    expect(screen.getAllByText('Nichts gefunden').length).toBeGreaterThan(0);
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });

  it('names the input with a static id and keeps no id on the host', async () => {
    await render(
      `<app-lookup id="booking-app" label="Antrag" emptyLabel="Nichts" clearLabel="Entfernen" [search]="search" />`,
      { imports: [LookupComponent], componentProperties: { search: () => of(HITS) } },
    );
    const input = screen.getByRole('combobox', { name: 'Antrag' });
    expect(input.id).toBe('booking-app');
    expect(document.querySelectorAll('#booking-app')).toHaveLength(1);
  });

  it('has no axe violations with open options and an error', async () => {
    const view = await render(Host);
    view.fixture.componentInstance.error.set('Bitte wählen');
    const box = screen.getByRole('combobox', { name: 'Antrag' }) as HTMLInputElement;
    type(box, 'La');
    jest.advanceTimersByTime(LOOKUP_DELAY_MS);
    view.fixture.detectChanges();
    expect(box).toHaveAttribute('aria-invalid', 'true');
    jest.useRealTimers();
    expect(await runAxe(view.container)).toHaveNoViolations();
  });
});
