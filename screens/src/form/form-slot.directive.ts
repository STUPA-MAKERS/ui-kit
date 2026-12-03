import { Directive, TemplateRef, inject, input } from '@angular/core';

/** The field that a slot template of a form gets (spec 002255). */
export interface FormSlotField {
  readonly id: string;
  readonly label: string;
  readonly value: unknown;
  /** The error text that the field shows now, or `''`. */
  readonly error: string;
  readonly required: boolean;
  /** Set the value of the field; the form marks it changed and touched. */
  readonly set: (value: unknown) => void;
}

/** The context of a slot template: `let-field` reads the field. */
export interface FormSlotContext {
  readonly $implicit: FormSlotField;
}

/**
 * The template of a `slot` field of a form (spec 002255). The app renders a field of its own
 * domain in it, for example its cost centre picker:
 *
 * ```html
 * <app-form-screen [form]="def()" ...>
 *   <ng-template appFormSlot="costCentre" let-field>
 *     <my-picker [id]="field.id" [label]="field.label" [value]="field.value"
 *       [error]="field.error" (picked)="field.set($event)" />
 *   </ng-template>
 * </app-form-screen>
 * ```
 */
@Directive({ selector: 'ng-template[appFormSlot]', standalone: true })
export class FormSlotDirective {
  /** The key of the slot field. */
  readonly appFormSlot = input.required<string>();
  readonly template = inject<TemplateRef<FormSlotContext>>(TemplateRef);

  static ngTemplateContextGuard(_dir: FormSlotDirective, _ctx: unknown): _ctx is FormSlotContext {
    return true;
  }
}
