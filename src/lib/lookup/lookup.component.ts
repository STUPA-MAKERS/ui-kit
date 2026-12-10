import { _IdGenerator } from '@angular/cdk/a11y';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  booleanAttribute,
  computed,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { Subject, debounceTime, switchMap, tap, catchError, of } from 'rxjs';
import { AutocompleteComponent } from '../autocomplete/autocomplete.component';
import { ErrorTextComponent } from '../error-text/error-text.component';
import { IconComponent } from '../icon/icon.component';
import type { IconName } from '../icon/icons';
import type { LookupOption, LookupSearch } from '../form/form.types';

/** The wait after the last key before the search runs (spec 003421). */
export const LOOKUP_DELAY_MS = 250;

/**
 * A field that searches records through the app and keeps the chosen one (spec 003421).
 * The app gives `search`; the field calls it 250 ms after the last key, cancels an older
 * search, shows a loading state and `emptyLabel` for no hits. The value is the whole
 * chosen option, so a stored choice keeps its label.
 *
 * ```html
 * <app-lookup label="Antrag" [search]="find" emptyLabel="Nichts gefunden"
 *   clearLabel="Auswahl entfernen" icon="file" [(value)]="chosen" />
 * ```
 */
@Component({
  selector: 'app-lookup',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AutocompleteComponent, ErrorTextComponent, IconComponent],
  templateUrl: './lookup.component.html',
  styleUrl: './lookup.component.scss',
  // `id` names the input: the host must not keep the attribute too, or the label points at it.
  host: { '[attr.id]': 'null' },
})
export class LookupComponent {
  readonly label = input.required<string>();
  readonly search = input.required<LookupSearch>();
  readonly emptyLabel = input.required<string>();
  readonly clearLabel = input.required<string>();
  readonly placeholder = input('');
  readonly icon = input<IconName | null>(null);
  readonly required = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly error = input('');
  readonly id = input(inject(_IdGenerator).getId('app-lookup-'));
  readonly value = model<LookupOption | null>(null);

  protected readonly query = signal('');
  protected readonly hits = signal<readonly LookupOption[]>([]);
  protected readonly loading = signal(false);
  private readonly searched = signal(false);
  protected readonly note = computed(() =>
    this.query().trim() && this.searched() && !this.loading() && this.hits().length === 0
      ? this.emptyLabel()
      : null,
  );
  protected readonly optionLabel = (o: LookupOption): string => o.label;
  protected readonly errorId = computed(() => `${this.id()}-error`);

  private readonly queries = new Subject<string>();

  constructor() {
    const sub = this.queries
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.searched.set(false);
        }),
        debounceTime(LOOKUP_DELAY_MS),
        switchMap((q) => this.search()(q).pipe(catchError(() => of([] as readonly LookupOption[])))),
      )
      .subscribe((hits) => {
        this.hits.set(hits);
        this.loading.set(false);
        this.searched.set(true);
      });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }

  protected onQuery(q: string): void {
    this.query.set(q);
    this.queries.next(q);
  }

  protected choose(option: LookupOption): void {
    this.value.set(option);
    this.hits.set([]);
    this.query.set('');
    this.searched.set(false);
  }

  protected clear(): void {
    this.value.set(null);
  }
}
