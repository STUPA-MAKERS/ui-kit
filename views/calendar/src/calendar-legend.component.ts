import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { EntryLook } from './calendar.types';
import { lookClass } from './calendar.util';

/** One sample of the legend: the look of an entry, or `off` for a day with the second surface. */
export interface LegendItem {
  readonly label: string;
  readonly look: EntryLook | 'off';
}

/**
 * The legend of a calendar grid: one line of samples, each with the look of an entry (003651)
 * or the surface of a day that is off, and its label. The view writes no text of its own
 * (003654).
 */
@Component({
  selector: 'app-calendar-legend',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="cl">
      @for (item of items(); track $index) {
        <li class="cl__item">
          <span class="cl__sample" [class]="sample(item)" aria-hidden="true"></span>{{ item.label }}
        </li>
      }
    </ul>
  `,
  styleUrl: './calendar-legend.component.scss',
})
export class CalendarLegendComponent {
  readonly items = input.required<readonly LegendItem[]>();

  protected sample(item: LegendItem): string {
    return item.look === 'off' ? 'cl__sample--off' : lookClass({ look: { tone: 'neutral', ...item.look } });
  }
}
