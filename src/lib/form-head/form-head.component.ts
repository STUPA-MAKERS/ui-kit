import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { ButtonComponent } from '../button/button.component';
import { ButtonGroupComponent } from '../button-group/button-group.component';
import { IconComponent } from '../icon/icon.component';
import type { IconName } from '../icon/icons';
import { UI_KIT_INTL } from '../intl/intl';

/**
 * The head bar of a form that takes the place of a detail (spec 001890, 003291): the icon
 * in the corner, the title with a quiet subtitle after it, and the X at the end (003290).
 * Every create and edit form uses this one component, so the heads cannot drift apart.
 *
 * ```html
 * <app-form-head icon="swap" heading="Buchung anlegen" [subtitle]="budget()" (cancel)="close()" />
 * ```
 *
 * `--form-head-side` sets the inset of the icon (the corner inset by default; 0 where the
 * head lines up with the page edge) and `--form-head-bg` the surface. With `docked` the bar
 * of the one-view layout shows the title, and the head stays for screen readers only.
 * Content goes after the X (a fade under the bar, or "Verwerfen" when `closable` is false).
 */
@Component({
  selector: 'app-form-head',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent, ButtonGroupComponent, IconComponent],
  host: { class: 'form-head', '[class.form-head--docked]': 'docked()' },
  templateUrl: './form-head.component.html',
  styleUrl: './form-head.component.scss',
})
export class FormHeadComponent {
  readonly heading = input.required<string>();
  /** The icon of the thing for a new one, the pen for an edit (001890). */
  readonly icon = input<IconName>('edit');
  /** Muted after the title, behind a middle dot. Empty shows none. */
  readonly subtitle = input<string | null | undefined>(null);
  /** The id of the title, for `aria-labelledby` of the form. */
  readonly headingId = input<string | null>(null);
  /** The level of the title: 1 on a page of its own, 2 in a pane. */
  readonly level = input<number>(2);
  /** The language of the title, when it differs from the page. */
  readonly lang = input<string | null | undefined>(null);
  /** The bar of the one-view layout shows the title and the X. */
  readonly docked = input(false);
  /** The X closes the form; false for a page without a way out. */
  readonly closable = input(true);
  /** The name of the X; "Abbrechen" by default. */
  readonly cancelLabel = input<string | null>(null);
  /** The X was pressed. */
  readonly cancel = output<void>();

  private readonly intl = inject(UI_KIT_INTL);
  protected readonly xLabel = computed(
    () => this.cancelLabel() ?? this.intl.translate('confirm.cancel'),
  );
}
