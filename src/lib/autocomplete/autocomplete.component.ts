import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  TemplateRef,
  afterRenderEffect,
  computed,
  contentChild,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { IconComponent } from '../icon/icon.component';
import {
  type FieldListPlace,
  anchorOutOfView,
  placeAtField,
  showInTopLayer,
  watchAnchoredPopover,
} from '../popover/anchored-popover';

let nextId = 0;

/** Space between the field and its hits. */
const GAP = 4;
/** The tallest the list of hits gets (14rem). */
const MAX_HEIGHT = 224;

/**
 * A search field with its hits in a list below it (a combobox), in the filled box of the
 * kit fields with the label inside. The page searches: it gets the text from
 * `queryChange`, and gives the hits as `options` and the open state as `open`.
 *
 * ```html
 * <app-autocomplete inputId="booking-app" [label]="…" [query]="q()" [options]="hits()"
 *   [open]="hits().length > 0" [picked]="chosen() ? q() : null" [clearLabel]="…"
 *   (queryChange)="search($event)" (choose)="pick($event)" (cleared)="clear()" />
 * ```
 *
 * A row shows `optionLabel(option)`, or the `ng-template` in the content
 * (`<ng-template let-o>…</ng-template>`). After a choice, `picked` is the text of the
 * choice: the field shows it with an × button that unlinks it.
 *
 * The hits open in the top layer at the field (003238), so a dialog or a scroll box
 * around the field does not clip them. They follow the field on a scroll and close on a
 * press outside.
 *
 * Keyboard: ArrowDown and ArrowUp move through the hits, Enter takes the active hit,
 * Escape closes the list until the next input. A row is also a button for a click.
 *
 * `--autocomplete-picked-wrap: anywhere` lets the chosen text wrap; by default it ends
 * with an ellipsis and shows the full text as a tooltip. Use it for a name or an e-mail.
 */
@Component({
  selector: 'app-autocomplete',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, NgTemplateOutlet],
  templateUrl: './autocomplete.component.html',
  styleUrl: './autocomplete.component.scss',
})
export class AutocompleteComponent<T> {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly inputId = input.required<string>();
  readonly label = input.required<string>();
  readonly name = input('');
  readonly placeholder = input('');
  /** The text in the field. */
  readonly query = input('');
  readonly options = input<readonly T[]>([]);
  /** The page has hits to show. */
  readonly open = input(false);
  /** The text of the choice, or null while nothing is chosen. */
  readonly picked = input<string | null>(null);
  /** The name of the × button after a choice ("Verknüpfung lösen"). */
  readonly clearLabel = input('');
  /** The chosen text wraps instead of ending with an ellipsis (a name, an e-mail). */
  readonly wrapPicked = input(false);
  readonly optionLabel = input<(option: T) => string>((option) => String(option));
  /** A required field: the label shows the required mark (spec 000502). */
  readonly required = input(false);
  readonly disabled = input(false);
  /** The field has an error; `describedBy` names the element of its text. */
  readonly invalid = input(false);
  readonly describedBy = input<string | null>(null);
  /** A search runs: the search icon turns (spec 003421). */
  readonly busy = input(false);
  /** A text in the list when it has no hits, for example "nothing found" (spec 003421). */
  readonly note = input<string | null>(null);

  readonly queryChange = output<string>();
  readonly choose = output<T>();
  readonly cleared = output<void>();

  protected readonly optionTemplate = contentChild(TemplateRef<{ $implicit: T }>);

  protected readonly listId = `app-ac-${nextId++}`;
  protected readonly active = signal(-1);
  private readonly dismissed = signal(false);
  protected readonly shown = computed(
    () => this.open() && !this.dismissed() && (this.options().length > 0 || !!this.note()),
  );

  protected readonly spot = signal<FieldListPlace | null>(null);
  private readonly box = viewChild<ElementRef<HTMLElement>>('box');
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');

  constructor() {
    watchAnchoredPopover({
      isOpen: () => this.shown(),
      inside: () => [this.host.nativeElement],
      ownScroll: () => this.list()?.nativeElement,
      close: () => this.dismiss(),
      follow: () => this.place(),
    });
    afterRenderEffect(() => {
      this.options();
      const list = this.list()?.nativeElement;
      if (!list) return;
      showInTopLayer(list);
      this.place();
    });
    // New hits: no active row until the arrow keys pick one.
    effect(() => {
      this.options();
      untracked(() => this.active.set(-1));
    });
  }

  protected optionId(index: number): string {
    return `${this.listId}-${index}`;
  }

  protected onInput(event: Event): void {
    this.dismissed.set(false);
    this.queryChange.emit((event.target as HTMLInputElement).value);
  }

  protected onKey(event: KeyboardEvent): void {
    const count = this.options().length;
    if (event.key === 'Escape') {
      if (!this.shown()) return;
      event.preventDefault();
      event.stopPropagation();
      this.dismiss();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (count === 0) return;
      event.preventDefault();
      this.dismissed.set(false);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const now = this.active();
      this.active.set(now < 0 ? (step > 0 ? 0 : count - 1) : (now + step + count) % count);
      this.reveal();
      return;
    }
    if (event.key === 'Enter' && this.shown() && this.active() >= 0) {
      event.preventDefault();
      this.pick(this.options()[this.active()]);
    }
  }

  protected pick(option: T): void {
    this.active.set(-1);
    this.choose.emit(option);
  }

  private dismiss(): void {
    this.dismissed.set(true);
    this.active.set(-1);
  }

  /** Under the field box, as wide as it, above it when the room below is too small. */
  private place(): void {
    const list = this.list()?.nativeElement;
    const box = this.box()?.nativeElement;
    if (!list || !box) return;
    const rect = box.getBoundingClientRect();
    if (anchorOutOfView(rect)) {
      this.dismiss();
      return;
    }
    this.spot.set(placeAtField(rect, list.scrollHeight, { gap: GAP, maxHeight: MAX_HEIGHT }));
  }

  private reveal(): void {
    const el = document.getElementById(this.optionId(this.active()));
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' });
  }
}
