import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { DialogBodyDirective, DialogComponent } from './dialog.component';

function pane(): HTMLElement {
  return screen.getByRole('dialog');
}

function backdrop(): HTMLElement {
  return document.querySelector('.dialog__backdrop') as HTMLElement;
}

describe('DialogComponent', () => {
  it('opens the backdrop in the top layer, so a sheet around it cannot cut it off', async () => {
    const show = jest.fn();
    const proto = HTMLElement.prototype as HTMLElement & { showPopover?: () => void };
    const had = proto.showPopover;
    proto.showPopover = show;
    try {
      await render(
        `<app-dialog heading="Namen ändern" [open]="true"><ng-template dialogBody>B</ng-template></app-dialog>`,
        {
          imports: [DialogComponent, DialogBodyDirective],
        },
      );
      expect(backdrop()).toHaveAttribute('popover', 'manual');
      expect(show).toHaveBeenCalledTimes(1);
      expect(show.mock.contexts[0]).toBe(backdrop());
    } finally {
      proto.showPopover = had;
    }
  });

  it('is not rendered while closed', async () => {
    await render(
      `<app-dialog heading="Hinweis" [open]="false"><ng-template dialogBody>Body</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders an accessible modal with a labelled title when open', async () => {
    await render(
      `<app-dialog heading="Antrag löschen?" [open]="true"><ng-template dialogBody>Body</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleName('Antrag löschen?');
  });

  it('shows a subtitle below the title and uses it as the description', async () => {
    await render(
      `<app-dialog heading="TOP hinzufügen" subtitle="34. Sitzung des Studierendenparlaments" [open]="true"><ng-template dialogBody>B</ng-template></app-dialog>`,
      { imports: [DialogComponent, DialogBodyDirective] },
    );
    const sub = screen.getByText('34. Sitzung des Studierendenparlaments');
    expect(sub).toHaveClass('dialog__subtitle');
    expect(pane()).toHaveAccessibleDescription('34. Sitzung des Studierendenparlaments');
    expect(pane()).toHaveAccessibleName('TOP hinzufügen');
  });

  it('renders no subtitle and no description without a subtitle', async () => {
    await render(
      `<app-dialog heading="X" [open]="true"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    expect(document.querySelector('.dialog__subtitle')).toBeNull();
    expect(pane()).not.toHaveAttribute('aria-describedby');
  });

  it('shows the title as a heading and a round close button with an icon', async () => {
    await render(
      `<app-dialog heading="Sitzung schließen?" [open]="true"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Sitzung schließen?' })).toHaveClass(
      'dialog__title',
    );
    const close = screen.getByRole('button', { name: 'Schließen' });
    expect(close).toHaveAttribute('title', 'Schließen');
    expect(close.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(close.textContent?.trim()).toBe('');
  });

  it('shows the actions as the footer group: main filled, danger red, others text', async () => {
    const action = jest.fn();
    await render(
      `<app-dialog heading="Antrag löschen?" [open]="true" [actions]="actions" (action)="onAction($event)">
         <ng-template dialogBody><p>Der Antrag wird gelöscht.</p></ng-template>
       </app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
        componentProperties: {
          actions: [
            { key: 'cancel', label: 'Abbrechen' },
            { key: 'save', label: 'Speichern', kind: 'main' },
            { key: 'delete', label: 'Löschen', kind: 'danger' },
          ],
          onAction: action,
        },
      },
    );
    const footer = document.querySelector('.dialog__footer') as HTMLElement;
    expect(footer).toContainElement(screen.getByRole('button', { name: 'Löschen' }));
    expect(screen.getByRole('button', { name: 'Löschen' })).toHaveClass('btn--danger');
    expect(screen.getByRole('button', { name: 'Speichern' })).toHaveClass('btn--fill');
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toHaveClass('btn--text');
    expect(screen.getByText('Der Antrag wird gelöscht.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(action).toHaveBeenCalledWith({ key: 'save' });
  });

  it('has no footer without actions', async () => {
    await render(
      `<app-dialog heading="X" [open]="true"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    expect(document.querySelector('.dialog__footer')).toBeNull();
  });

  it('emits closed when the close button is pressed', async () => {
    const closed = jest.fn();
    await render(
      `<app-dialog heading="X" [open]="true" (closed)="onClosed()"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
        componentProperties: { onClosed: closed },
      },
    );
    await userEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('moves focus into the dialog on open (a11y focus management)', async () => {
    await render(
      `<app-dialog heading="X" [open]="true"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    await new Promise((r) => setTimeout(r, 0)); // queueMicrotask-Fokus abwarten
    const closeBtn = screen.getByRole('button', { name: 'Schließen' });
    expect(document.activeElement).toBe(closeBtn);
  });

  it('leaves the focus in a field when the actions change', async () => {
    const view = await render(
      `<app-dialog heading="Rolle" [open]="true" [actions]="actions">
        <ng-template dialogBody><input aria-label="Schlüssel" /></ng-template>
      </app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
        componentProperties: { actions: [{ key: 'save', label: 'Speichern', disabled: true }] },
      },
    );
    await new Promise((r) => setTimeout(r));
    const field = screen.getByRole('textbox', { name: 'Schlüssel' });
    field.focus();
    view.fixture.componentInstance.actions = [{ key: 'save', label: 'Speichern' }];
    view.detectChanges();
    await new Promise((r) => setTimeout(r));
    expect(field).toHaveFocus();
  });

  it('traps Tab within the dialog (focus-trap)', async () => {
    await render(
      `<app-dialog heading="X" [open]="true"><ng-template dialogBody><button>Body-Btn</button></ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    await new Promise((r) => setTimeout(r, 0));
    const buttons = screen.getAllByRole('button');
    buttons[buttons.length - 1].focus();
    // Tab am letzten Element → zurück zum ersten (kein Verlassen des Dialogs).
    await userEvent.tab();
    expect(document.activeElement).toBe(buttons[0]);
  });

  it('restores focus to the opener when closed', async () => {
    const view = await render(
      `<button id="opener">Open</button><app-dialog heading="X" [open]="open"><ng-template dialogBody>B</ng-template></app-dialog>`,
      { imports: [DialogComponent, DialogBodyDirective], componentProperties: { open: false } },
    );
    const opener = document.getElementById('opener') as HTMLButtonElement;
    opener.focus();
    view.rerender({ componentProperties: { open: true } });
    await new Promise((r) => setTimeout(r, 0));
    view.rerender({ componentProperties: { open: false } });
    expect(document.activeElement).toBe(opener);
  });

  it('applies the large size modifier', async () => {
    await render(
      `<app-dialog heading="X" [open]="true" size="lg"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    expect(pane()).toHaveClass('dialog--lg');
  });

  it('applies the md size modifier', async () => {
    await render(
      `<app-dialog heading="X" [open]="true" size="md"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    expect(pane()).toHaveClass('dialog--md');
    expect(pane()).not.toHaveClass('dialog--lg');
  });

  it('applies the tight body only when asked (002905)', async () => {
    await render(
      `<app-dialog heading="X" [open]="true" body="tight"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    expect(pane()).toHaveClass('dialog--tight');
  });

  it('ends a tight dialog without actions with its body (003239)', async () => {
    await render(
      `<app-dialog heading="X" [open]="true" body="tight"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    expect(pane().lastElementChild).toHaveClass('dialog__body');
  });

  it('keeps the normal body by default', async () => {
    await render(
      `<app-dialog heading="X" [open]="true"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    expect(pane()).not.toHaveClass('dialog--tight');
  });

  it('closes on a backdrop click but not on a click inside the pane', async () => {
    const closed = jest.fn();
    await render(
      `<app-dialog heading="X" [open]="true" (closed)="onClosed()"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
        componentProperties: { onClosed: closed },
      },
    );
    // Click inside the pane → stopPropagation → does NOT close.
    fireEvent.click(pane());
    expect(closed).not.toHaveBeenCalled();
    // Click the backdrop → closes.
    fireEvent.click(backdrop());
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape when open and ignores Escape when closed', async () => {
    const closed = jest.fn();
    const view = await render(
      `<app-dialog heading="X" [open]="open" (closed)="onClosed()"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
        componentProperties: { open: true, onClosed: closed },
      },
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(closed).toHaveBeenCalledTimes(1);

    // Closed → Escape is a no-op.
    view.rerender({ componentProperties: { open: false, onClosed: closed } });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('ignores non-Tab keydowns and Tab when closed (focus-trap guard)', async () => {
    const view = await render(
      `<app-dialog heading="X" [open]="open"><ng-template dialogBody><button>Inner</button></ng-template></app-dialog>`,
      { imports: [DialogComponent, DialogBodyDirective], componentProperties: { open: true } },
    );
    // Non-Tab key → handler returns early (no throw).
    expect(() => fireEvent.keyDown(document, { key: 'a' })).not.toThrow();
    // Close → Tab handler returns early because !open.
    view.rerender({ componentProperties: { open: false } });
    expect(() => fireEvent.keyDown(document, { key: 'Tab' })).not.toThrow();
  });

  it('wraps Shift+Tab from the first focusable back to the last', async () => {
    await render(
      `<app-dialog heading="X" [open]="true"><ng-template dialogBody><button>Inner</button></ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    await new Promise((r) => setTimeout(r, 0));
    const buttons = screen.getAllByRole('button');
    const first = buttons[0];
    first.focus();
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(buttons[buttons.length - 1]);
  });

  it('keeps focus inside the dialog when the only focusable is the close button', async () => {
    await render(
      `<app-dialog heading="X" [open]="true"><ng-template dialogBody>Body</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    await new Promise((r) => setTimeout(r, 0));
    const close = screen.getByRole('button', { name: 'Schließen' });
    close.focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(close);
  });

  it('focuses the pane itself when it has no focusable children (Tab guard)', async () => {
    const view = await render(
      `<app-dialog heading="X" [open]="true"><ng-template dialogBody>Body</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    const paneEl = pane();
    // Strip all focusable descendants so the focus-trap takes the empty-pane path.
    paneEl.querySelectorAll('button').forEach((b) => b.remove());
    const focusSpy = jest.spyOn(paneEl, 'focus');
    const evt = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true });
    const prevent = jest.spyOn(evt, 'preventDefault');
    document.dispatchEvent(evt);
    view.fixture.detectChanges();
    expect(prevent).toHaveBeenCalled();
    expect(focusSpy).toHaveBeenCalled();
  });

  it('locks body scroll while open and restores it on close', async () => {
    document.documentElement.style.overflow = 'scroll';
    const view = await render(
      `<app-dialog heading="X" [open]="open"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
        componentProperties: { open: false },
      },
    );
    expect(document.documentElement.style.overflow).toBe('scroll');
    view.rerender({ componentProperties: { open: true } });
    expect(document.documentElement.style.overflow).toBe('hidden');
    view.rerender({ componentProperties: { open: false } });
    expect(document.documentElement.style.overflow).toBe('scroll');
    document.documentElement.style.overflow = '';
  });

  it('locks scroll when initially opened (firstChange path)', async () => {
    await render(
      `<app-dialog heading="X" [open]="true"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    expect(document.documentElement.style.overflow).toBe('hidden');
    document.documentElement.style.overflow = '';
  });

  it('unlocks body scroll when destroyed while open', async () => {
    const view = await render(
      `<app-dialog heading="X" [open]="true"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    expect(document.documentElement.style.overflow).toBe('hidden');
    view.fixture.destroy();
    expect(document.documentElement.style.overflow).not.toBe('hidden');
  });

  // jsdom assigns its own event.timeStamp, so velocity in onDragEnd cannot be
  // controlled via fireEvent. Drive the drag handlers directly with synthetic
  // TouchEvent-shaped objects that carry explicit clientY/timeStamp.
  function makeTouch(clientY: number, timeStamp: number): TouchEvent {
    return { touches: [{ clientY }], timeStamp } as unknown as TouchEvent;
  }

  it('closes via drag-to-dismiss when dragged far enough down', async () => {
    const closed = jest.fn();
    const view = await render(
      `<app-dialog heading="X" [open]="true" (closed)="onClosed()"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
        componentProperties: { onClosed: closed },
      },
    );
    const cmp = view.fixture.debugElement.children[0].componentInstance as DialogComponent;
    cmp.onDragStart(makeTouch(0, 0));
    cmp.onDragMove(makeTouch(200, 100)); // 200px down (> 120 threshold)
    cmp.onDragEnd(makeTouch(200, 2000)); // slow but far → close
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('closes on a fast downward flick (high velocity)', async () => {
    const closed = jest.fn();
    const view = await render(
      `<app-dialog heading="X" [open]="true" (closed)="onClosed()"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
        componentProperties: { onClosed: closed },
      },
    );
    const cmp = view.fixture.debugElement.children[0].componentInstance as DialogComponent;
    cmp.onDragStart(makeTouch(0, 0));
    cmp.onDragMove(makeTouch(60, 50));
    cmp.onDragEnd(makeTouch(60, 50)); // 60px in ~50ms → velocity > 0.5 → close
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('snaps back when dragged only a little and slowly (no close)', async () => {
    const closed = jest.fn();
    const view = await render(
      `<app-dialog heading="X" [open]="true" (closed)="onClosed()"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
        componentProperties: { onClosed: closed },
      },
    );
    const cmp = view.fixture.debugElement.children[0].componentInstance as DialogComponent;
    const paneEl = pane();
    cmp.onDragStart(makeTouch(0, 0));
    cmp.onDragMove(makeTouch(20, 5000));
    cmp.onDragEnd(makeTouch(20, 5000)); // 20px over 5000ms → velocity 0.004 → snap back
    expect(closed).not.toHaveBeenCalled();
    expect(paneEl.style.transform).toBe('');
  });

  it('ticks once when the drag passes the way that closes the sheet', async () => {
    const vibrate = jest.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    try {
      const view = await render(
        `<app-dialog heading="X" [open]="true"><ng-template dialogBody>B</ng-template></app-dialog>`,
        {
          imports: [DialogComponent, DialogBodyDirective],
        },
      );
      const cmp = view.fixture.debugElement.children[0].componentInstance as DialogComponent;
      cmp.onDragStart(makeTouch(0, 0));
      cmp.onDragMove(makeTouch(100, 10));
      expect(vibrate).not.toHaveBeenCalled();
      cmp.onDragMove(makeTouch(130, 20));
      cmp.onDragMove(makeTouch(160, 30));
      expect(vibrate).toHaveBeenCalledTimes(1);
      // Back above the line and down again: a second tick.
      cmp.onDragMove(makeTouch(90, 40));
      cmp.onDragMove(makeTouch(140, 50));
      expect(vibrate).toHaveBeenCalledTimes(2);
    } finally {
      delete (navigator as { vibrate?: unknown }).vibrate;
    }
  });

  it('only drags down, never up (clamped at 0)', async () => {
    const view = await render(
      `<app-dialog heading="X" [open]="true"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    const cmp = view.fixture.debugElement.children[0].componentInstance as DialogComponent;
    const paneEl = pane();
    cmp.onDragStart(makeTouch(100, 0));
    cmp.onDragMove(makeTouch(40, 50)); // upward → clamped to 0
    expect(paneEl.style.transform).toBe('translateY(0px)');
  });

  it('ignores multi-touch drag starts and stray move/end without an active drag', async () => {
    const view = await render(
      `<app-dialog heading="X" [open]="true"><ng-template dialogBody>B</ng-template></app-dialog>`,
      {
        imports: [DialogComponent, DialogBodyDirective],
      },
    );
    const cmp = view.fixture.debugElement.children[0].componentInstance as DialogComponent;
    const paneEl = pane();
    // Two-finger start → dragging never begins.
    cmp.onDragStart({
      touches: [{ clientY: 0 }, { clientY: 10 }],
      timeStamp: 0,
    } as unknown as TouchEvent);
    cmp.onDragMove(makeTouch(200, 50)); // ignored (not dragging)
    expect(paneEl.style.transform).toBe('');
    // touchend without an active drag → no-op (no throw, no close).
    expect(() => cmp.onDragEnd(makeTouch(200, 50))).not.toThrow();
  });
});

describe('DialogComponent head', () => {
  /** § NF/usability/layout/001341: the capitals of the title sit as far from the top as from the side. */
  it('sets the top padding of the head from the side distance less the 12px above the capitals', () => {
    // jsdom applies no component styles, so this reads the SCSS.
    const scss = readFileSync(join(__dirname, 'dialog.component.scss'), 'utf8');
    const start = scss.indexOf('.dialog__header {');
    const rule = scss.slice(start, scss.indexOf('}', start));
    expect(rule).toMatch(/padding: calc\(var\(--space-[45]\) - 12px\)/);
  });
});
