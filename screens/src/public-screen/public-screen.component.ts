import { _IdGenerator } from '@angular/cdk/a11y';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  contentChild,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ButtonComponent,
  ButtonGroupComponent,
  ButtonLinkComponent,
  EmptyStateComponent,
  IconComponent,
  PageFrame,
  PageHeaderComponent,
  SkeletonComponent,
  ToastService,
  UI_KIT_INTL,
  type Action,
  type FrameCrumb,
  type LoadState,
  type ScreenHead,
} from '@stupa-makers/ui-kit';

import { ScreenBodyDirective } from '../detail-screen/detail-screen.component';

/** One step of the crumb trail in the public header ("Start › Öffentliche Protokolle"). */
export type PublicCrumb = FrameCrumb;

/**
 * The public screen (002245): a copy of the public pages of STUPA-Workflow (Erklärung zur
 * Barrierefreiheit, Öffentliche Protokolle, Beschlüsse). The shell draws the public frame (the
 * header with the crumbs of the screen, 001356); the screen draws the title in 28 px at the top
 * left (003493), the lede, the pill buttons and the body. It fills the content area and the
 * window height, and only the body scrolls (003492).
 */
@Component({
  selector: 'app-public-screen',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    ButtonComponent,
    ButtonGroupComponent,
    ButtonLinkComponent,
    EmptyStateComponent,
    IconComponent,
    PageHeaderComponent,
    SkeletonComponent,
  ],
  templateUrl: './public-screen.component.html',
  styleUrl: './public-screen.component.scss',
})
export class PublicScreenComponent {
  readonly head = input.required<ScreenHead>();
  readonly state = input<LoadState<unknown>>({ state: 'ready', data: null });
  /** The line under the title. */
  readonly lede = input<string | null>(null);
  readonly crumbs = input<readonly PublicCrumb[]>([]);
  /** The pill buttons under the lede ("Beschlüsse"): a route is a link, else an (action). */
  readonly actions = input<readonly Action[]>([]);
  /** The rows of the skeleton while it loads (Barrierefreiheit 6, Protokolle 4). */
  readonly skeletonRows = input(6);
  /** The text of a load error, for the face (002405). */
  protected readonly failed = computed(() => {
    const s = this.state();
    return s.state === 'error' ? s.message : null;
  });
  /** The pill button in the empty state ("Zur Startseite"). */
  readonly emptyAction = input<Action | null>(null);

  readonly acted = output<{ readonly key: string }>({ alias: 'action' });

  protected readonly intl = inject(UI_KIT_INTL);
  private readonly toasts = inject(ToastService);
  protected readonly body = contentChild(ScreenBodyDirective);
  protected readonly titleId = inject(_IdGenerator).getId('app-public-screen-title-');

  protected readonly empty = computed(() => {
    const s = this.state();
    return s.state === 'empty' ? s : null;
  });
  private readonly errorToast = signal<number | null>(null);

  constructor() {
    this.toastOnError();
    this.tellFrame();
  }

  /** The screen fills the window, and the public header shows its crumbs (003492). */
  private tellFrame(): void {
    const frame = inject(PageFrame);
    frame.fill.set(true);
    effect(() => {
      const crumbs = this.crumbs();
      untracked(() => frame.crumbs.set(crumbs));
    });
    inject(DestroyRef).onDestroy(() => {
      frame.fill.set(false);
      frame.crumbs.set([]);
    });
  }

  /** A load error is a toast with Erneut versuchen, as `app-load-error` of the app shows it. */
  private toastOnError(): void {
    const hide = (): void => {
      const id = this.errorToast();
      if (id !== null) this.toasts.dismiss(id);
      this.errorToast.set(null);
    };
    effect(() => {
      const s = this.state();
      untracked(() => {
        if (s.state !== 'error') return hide();
        if (this.errorToast() !== null) return;
        this.errorToast.set(
          this.toasts.show({
            text: s.message,
            action: { key: 'retry', label: this.intl.translate('note.retry'), icon: 'reload' },
            kind: 'error',
            sticky: true,
            closed: (how) => {
              this.errorToast.set(null);
              if (how === 'action') s.retry();
            },
          }),
        );
      });
    });
    inject(DestroyRef).onDestroy(hide);
  }
}
