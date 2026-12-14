import { Injectable, signal } from '@angular/core';

import type { RouteLink } from '../screen/screen.types';

/** One step of the crumb trail that the public header shows ("Start › Öffentliche Protokolle"). */
export interface FrameCrumb {
  readonly label: string;
  /** Without a link the step is the current page. */
  readonly link?: RouteLink;
}

/**
 * What the page tells the frame around it (`app-shell`).
 *
 * `fill`: the page fills the viewport and scrolls only inside its own panes (a list and a
 * detail side by side). The frame then keeps only a small gap at the bottom, so the page
 * itself does not scroll. The page sets it and must clear it when it goes away;
 * `injectListDetailPage` of `@stupa-makers/ui-kit/shell` does both.
 *
 * `crumbs`: the crumb trail of a public screen, which the public header shows after the logo
 * (spec 003492). The page sets it and must clear it when it goes away.
 */
@Injectable({ providedIn: 'root' })
export class PageFrame {
  readonly fill = signal(false);
  readonly crumbs = signal<readonly FrameCrumb[]>([]);
}
