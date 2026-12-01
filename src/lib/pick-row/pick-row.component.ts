import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AvatarComponent } from '../avatar/avatar.component';
import { IconComponent } from '../icon/icon.component';
import { TruncatedDirective } from '../truncated/truncated.directive';

/**
 * One choice of a pick dialog (app spec 001790): a tile of a row group on surface 3 with
 * a title, an optional subtitle and, for a person, the avatar before the text (app spec
 * 002903). No radio circle: the chosen row shows a check mark after its text. The radio
 * input stays for the keyboard and the screen reader, but it is invisible.
 *
 * `<app-pick-row name="todo-pick" [value]="r.id" [label]="r.title" [sub]="r.sub" [checked]="on" (chosen)="pick.set(r.id)" />`
 *
 * The host has no box (`display: contents`), so the row is the item of the list around it.
 * The rows of one list form one group: the first and the last row round the outer corners.
 */
@Component({
  selector: 'app-pick-row',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IconComponent, TruncatedDirective],
  templateUrl: './pick-row.component.html',
  styleUrl: './pick-row.component.scss',
})
export class PickRowComponent {
  /** The name of the radio group: the same for every row of one list. */
  readonly name = input.required<string>();
  readonly value = input.required<string>();
  /** The title of the row, also its accessible name. */
  readonly label = input.required<string>();
  readonly sub = input<string | null | undefined>(null);
  readonly checked = input(false);
  readonly disabled = input(false);
  /** A person: the avatar of this principal goes before the text. */
  readonly principalId = input<string | null | undefined>(undefined);
  /** The row was chosen. */
  readonly chosen = output();
}
