import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';

/**
 * The field that renames a text in place (spec 003298). It takes
 * the font of its host, wraps a long text over several lines and grows with it. It gets the
 * focus with the cursor at the end. `Enter` commits, `Escape` cancels, a blur leaves; the
 * host decides what each one does. A line break never enters the text.
 */
@Component({
  selector: 'app-inline-edit',
  templateUrl: './inline-edit.component.html',
  styleUrl: './inline-edit.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InlineEditComponent {
  readonly value = model('');
  readonly label = input.required<string>();
  readonly maxlength = input(300);
  readonly enterHint = input<'done' | 'enter'>('done');
  readonly focusKey = input<string | null>(null);

  readonly committed = output<void>();
  readonly cancelled = output<void>();
  readonly left = output<void>();

  private readonly box = viewChild.required<ElementRef<HTMLTextAreaElement>>('box');

  constructor() {
    afterNextRender(() => {
      const el = this.box().nativeElement;
      this.fit(el);
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  }

  /** A pasted line break turns into a space: the binding writes the clean text back. */
  onInput(el: HTMLTextAreaElement): void {
    this.value.set(el.value.replace(/[\r\n]+/g, ' '));
    this.fit(el);
  }

  onEnter(event: Event): void {
    event.preventDefault();
    this.committed.emit();
  }

  onEscape(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.cancelled.emit();
  }

  /** A browser without `field-sizing: content` grows the field by its scroll height. */
  private fit(el: HTMLTextAreaElement): void {
    if (typeof CSS !== 'undefined' && CSS.supports?.('field-sizing', 'content')) return;
    el.style.setProperty('height', 'auto');
    el.style.setProperty('height', `${el.scrollHeight}px`);
  }
}
