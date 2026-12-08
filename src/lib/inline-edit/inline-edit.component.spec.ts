import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { fireEvent, screen } from '@testing-library/angular';
import { runAxe } from '../../../testing/a11y';
import { InlineEditComponent } from './inline-edit.component';

@Component({
  imports: [InlineEditComponent],
  template: `<app-inline-edit
    label="Titel"
    [(value)]="text"
    (committed)="log.push('commit')"
    (cancelled)="log.push('cancel')"
    (left)="log.push('leave')"
  />`,
})
class HostComponent {
  readonly text = signal('Raum buchen');
  readonly log: string[] = [];
}

describe('InlineEditComponent', () => {
  async function setup() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    return {
      fixture,
      host: fixture.componentInstance,
      field: screen.getByRole('textbox', { name: 'Titel' }) as HTMLTextAreaElement,
    };
  }

  it('has no axe violations', async () => {
    await setup();
    expect(await runAxe(document.body)).toHaveNoViolations();
  });

  it('takes the focus with the cursor at the end', async () => {
    const { field } = await setup();
    expect(field).toHaveFocus();
    expect(field.selectionStart).toBe('Raum buchen'.length);
    expect(field.getAttribute('enterkeyhint')).toBe('done');
  });

  it('keeps line breaks out and reports Enter, Escape and a blur', async () => {
    const { fixture, host, field } = await setup();
    fireEvent.input(field, { target: { value: 'Raum\nA' } });
    expect(host.text()).toBe('Raum A');
    fixture.detectChanges();
    expect(field.value).toBe('Raum A');
    fireEvent.keyDown(field, { key: 'Enter' });
    fireEvent.keyDown(field, { key: 'Escape' });
    fireEvent.blur(field);
    expect(host.log).toEqual(['commit', 'cancel', 'leave']);
  });

  it('grows by its scroll height where the browser cannot size it', async () => {
    const supports = CSS.supports;
    CSS.supports = () => false;
    const { field } = await setup();
    fireEvent.input(field, { target: { value: 'lang' } });
    expect(field.style.height).toMatch(/px$/);
    CSS.supports = supports;
  });
});
