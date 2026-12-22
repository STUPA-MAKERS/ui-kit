import { ChangeDetectionStrategy, Component, Input, signal } from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';

let nextId = 0;

/**
 * Filled text field with the label inside the box, a hint and an error. Implements
 * ControlValueAccessor for reactive forms and `ngModel`.
 */
@Component({
  selector: 'app-input',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: InputComponent, multi: true }],
  templateUrl: './input.component.html',
  styleUrl: './input.component.scss',
})
export class InputComponent implements ControlValueAccessor {
  @Input() label = '';
  @Input() type = 'text';
  @Input() placeholder = '';
  @Input() hint = '';
  /**
   * The language of the label and the hint when it is not the language of the page, for
   * example a form text in a fallback language (WCAG 3.1.2). `null` keeps the page language.
   */
  @Input() textLang: string | null = null;
  @Input() error = '';
  @Input() required = false;
  /** Accessible name when the field has no visible label (for example a search field). */
  @Input() ariaLabel = '';
  /**
   * A unit at the end of the box, on the line of the value ("Tage", "Minuten"). The
   * control names it in its description, so a screen reader reads "30, Tage".
   */
  @Input() suffix = '';
  /** The value is code (a key, a path): it shows in the monospace font (spec 002792). */
  @Input() code = false;
  @Input() id = `app-input-${nextId++}`;

  readonly value = signal('');
  readonly disabled = signal(false);

  private onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};

  get describedBy(): string | null {
    const message = this.error ? [`${this.id}-error`] : this.hint ? [`${this.id}-hint`] : [];
    const ids = [...(this.suffix ? [`${this.id}-suffix`] : []), ...message];
    return ids.length ? ids.join(' ') : null;
  }

  onInput(event: Event): void {
    const v = (event.target as HTMLInputElement).value;
    this.value.set(v);
    this.onChange(v);
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }
  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }
}
