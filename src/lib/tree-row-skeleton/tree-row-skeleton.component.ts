import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The placeholder of one row of a cost-centre tree while the tree loads (app spec 000893):
 * the chevron column, a name bar, an amount bar and, with `bar`, the usage bar under them.
 *
 * `<app-tree-row-skeleton [depth]="1" [width]="62" [bar]="true" />`
 *
 * The host is the row, so it is the item of the tree around it. A denser tree sets
 * `--tree-row-min-height`.
 */
@Component({
  selector: 'app-tree-row-skeleton',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[style.--tn-depth]': 'depth()' },
  templateUrl: './tree-row-skeleton.component.html',
  styleUrl: './tree-row-skeleton.component.scss',
})
export class TreeRowSkeletonComponent {
  /** The level of the row: each level indents it. */
  readonly depth = input(0);
  /** The width of the name bar, in percent of the name column. */
  readonly width = input(70);
  /** Draw the usage bar under the line. */
  readonly bar = input(false);
}
