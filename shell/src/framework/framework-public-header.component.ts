import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ButtonComponent,
  ButtonGroupComponent,
  ButtonLinkComponent,
  FilterSelectComponent,
  IconComponent,
  MEDIA,
  mediaQuery,
  PageFrame,
  ThemeService,
  UiKitTranslatePipe,
  type Action,
  type FilterSelectOption,
} from '@stupa-makers/ui-kit';

import { ShellMenuComponent } from '../shell-menu/shell-menu.component';
import { FRAMEWORK } from './framework';

type ThemedSrc = string | { readonly light: string; readonly dark: string };

/**
 * The segments of a path of `n` segments that are hidden when `count` of them are short
 * (003492): the middle ones from the second on, then the first. The current (last) segment is
 * never short.
 */
export function shortSegments(n: number, count: number): ReadonlySet<number> {
  const order = n > 1 ? [...Array.from({ length: n - 2 }, (_, i) => i + 1), 0] : [];
  return new Set(order.slice(0, Math.max(0, count)));
}

/** One shown segment of a path: an item, or one "…" in place of the hidden items before it. */
export interface PathSegment<T> {
  readonly item: T;
  readonly last: boolean;
  readonly more: boolean;
}

/**
 * The segments of a path with its hidden items folded into one "…" (003492). The "…" stands in
 * place of the hidden items and carries the last hidden item, so it links to that page.
 */
export function foldSegments<T>(items: readonly T[], hidden: ReadonlySet<number>): readonly PathSegment<T>[] {
  return items.flatMap((item, i) =>
    hidden.has(i) && hidden.has(i + 1) ? [] : [{ item, last: i === items.length - 1, more: hidden.has(i) }],
  );
}

/**
 * The top bar of the public frame: the wordmark (the mark on a phone), the crumbs of the screen, the language, the menus
 * "Barrierefreiheit", "Hilfe" and "Info" (spec 003491), and the public actions of the config, for example "Anmelden".
 * The dark theme is the switch in "Barrierefreiheit", because one setting has one switch on a
 * screen (000593). The bar sticks to the top; it is solid in the page colour and ends in the
 * hairline of a scrolled head once content runs under it (002010).
 * (spec 002263)
 */
@Component({
  selector: 'app-framework-public-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    UiKitTranslatePipe,
    ButtonComponent,
    ButtonGroupComponent,
    ButtonLinkComponent,
    FilterSelectComponent,
    IconComponent,
    ShellMenuComponent,
  ],
  templateUrl: './framework-public-header.component.html',
  styleUrl: './framework-public-header.component.scss',
})
export class FrameworkPublicHeaderComponent {
  protected readonly config = inject(FRAMEWORK);
  private readonly theme = inject(ThemeService);

  /**
   * The crumb trail of the public screen (spec 003492): after the logo, on a phone in a bar
   * at the bottom of the window.
   */
  protected readonly crumbs = inject(PageFrame).crumbs;

  protected readonly phone = mediaQuery(MEDIA.phone);

  /** How many segments show only "…", so the path fits into the bar of a phone. */
  protected readonly shortCount = signal(0);
  protected readonly short = computed(() =>
    this.phone() ? shortSegments(this.crumbs().length, this.shortCount()) : new Set<number>(),
  );

  protected readonly segments = computed(() => foldSegments(this.crumbs(), this.short()));
  /** Every segment before the current one is short; only now may the current name shrink. */
  protected readonly tight = computed(
    () => this.phone() && this.crumbs().length > 0 && this.short().size >= this.crumbs().length - 1,
  );
  private readonly path = viewChild('path', { read: ElementRef });

  /** An action or a help entry without a route was chosen: its key. */
  readonly action = output<string>();

  /** The page has scrolled, so content runs under the bar. */
  protected readonly under = signal(false);

  protected readonly helpItems = computed<readonly Action[]>(() => this.config.help?.items() ?? []);
  protected readonly infoNote = computed(() => this.config.info?.note() ?? '');
  protected readonly infoItems = computed<readonly Action[]>(() => this.config.info?.items() ?? []);
  protected readonly headActions = computed<readonly Action[]>(
    () => this.config.publicHead?.actions() ?? [],
  );
  protected readonly languageOptions = computed<readonly FilterSelectOption[]>(() =>
    this.config.languages.map((l) => ({ value: l.value, label: l.label })),
  );

  protected readonly markSrc = computed(() => this.themed(this.config.brand.mark));
  protected readonly wordmarkSrc = computed(() =>
    this.themed(this.config.brand.wordmark ?? this.config.brand.mark),
  );

  constructor() {
    effect(() => {
      this.crumbs();
      this.phone();
      untracked(() => this.shortCount.set(0));
    });
    // One more short segment per render until the path fits or only the current one is left.
    afterRenderEffect(() => {
      const el = this.path()?.nativeElement as HTMLElement | undefined;
      const count = this.shortCount();
      const most = Math.max(0, this.crumbs().length - 1);
      if (el && this.phone() && count < most && el.scrollWidth > el.clientWidth) {
        this.shortCount.set(count + 1);
      }
    });
    const reset = (): void => this.shortCount.set(0);
    window.addEventListener('resize', reset, { passive: true });
    inject(DestroyRef).onDestroy(() => window.removeEventListener('resize', reset));
    const state = { frame: 0 };
    const check = (): void => {
      state.frame = 0;
      this.under.set((document.scrollingElement?.scrollTop ?? window.scrollY) > 0);
    };
    const onScroll = (): void => {
      if (!state.frame) state.frame = requestAnimationFrame(check);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    state.frame = requestAnimationFrame(check);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('scroll', onScroll);
      if (state.frame) cancelAnimationFrame(state.frame);
    });
  }

  private themed(src: ThemedSrc): string {
    return typeof src === 'string' ? src : src[this.theme.resolved()];
  }
}
