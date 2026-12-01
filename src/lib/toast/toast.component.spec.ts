import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { matchOnly } from '../../../testing/media';
import { MEDIA } from '../breakpoints/breakpoints';
import { DefaultUiKitIntl, UI_KIT_INTL } from '../intl/intl';
import { TOAST_LEAVE_MAX_MS, TOAST_SWIPE_CLOSE_PX, ToastComponent } from './toast.component';
import { ToastService } from './toast.service';

describe('ToastComponent + ToastService', () => {
  it('puts the stack in the top layer for a toast and takes it out once the stack is empty', async () => {
    type Pop = HTMLElement & { showPopover?: () => void; hidePopover?: () => void };
    const proto = HTMLElement.prototype as Pop;
    const had = [proto.showPopover, proto.hidePopover, proto.matches] as const;
    const show = jest.fn(function (this: HTMLElement) {
      this.dataset['open'] = '1';
    });
    const hide = jest.fn(function (this: HTMLElement) {
      delete this.dataset['open'];
    });
    proto.showPopover = show;
    proto.hidePopover = hide;
    proto.matches = function (this: HTMLElement, selector: string): boolean {
      return selector === ':popover-open'
        ? this.dataset['open'] === '1'
        : had[2].call(this, selector);
    };
    try {
      const { fixture } = await render(ToastComponent);
      expect(document.querySelector('.toasts')).toHaveAttribute('popover', 'manual');
      expect(show).not.toHaveBeenCalled();
      const svc = fixture.debugElement.injector.get(ToastService);
      const id = svc.show({ text: 'Gespeichert', kind: 'success', sticky: true });
      fixture.detectChanges();
      await fixture.whenStable();
      expect(show).toHaveBeenCalledTimes(1);
      const second = svc.show({ text: 'Noch einer', sticky: true });
      fixture.detectChanges();
      await fixture.whenStable();
      expect(show).toHaveBeenCalledTimes(2);
      svc.dismiss(id);
      svc.dismiss(second);
      fixture.detectChanges();
      await fixture.whenStable();
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect((document.querySelector('.toasts') as HTMLElement).dataset['open']).toBeUndefined();
    } finally {
      [proto.showPopover, proto.hidePopover, proto.matches] = had;
    }
  });

  it('takes a leaving toast out after the longest leave time, also when its animation never ends', async () => {
    const { fixture } = await render(ToastComponent);
    const leave = (
      fixture.componentInstance as unknown as {
        leave: (event: { target: Element; animationComplete: () => void }) => void;
      }
    ).leave.bind(fixture.componentInstance);
    const el = document.createElement('div');
    const stuck = { finished: new Promise<never>(() => undefined) };
    (el as unknown as { getAnimations: () => unknown[] }).getAnimations = () => [stuck];
    const animationComplete = jest.fn();
    leave({ target: el, animationComplete });
    expect(el).toHaveClass('toast--leaving');
    expect(animationComplete).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, TOAST_LEAVE_MAX_MS + 50));
    expect(animationComplete).toHaveBeenCalledTimes(1);
  });

  it('takes a leaving toast out once, when its animation ends before the longest leave time', async () => {
    const { fixture } = await render(ToastComponent);
    const leave = (
      fixture.componentInstance as unknown as {
        leave: (event: { target: Element; animationComplete: () => void }) => void;
      }
    ).leave.bind(fixture.componentInstance);
    const el = document.createElement('div');
    (el as unknown as { getAnimations: () => unknown[] }).getAnimations = () => [
      { finished: Promise.resolve() },
    ];
    const animationComplete = jest.fn();
    leave({ target: el, animationComplete });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(animationComplete).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, TOAST_LEAVE_MAX_MS + 50));
    expect(animationComplete).toHaveBeenCalledTimes(1);
  });

  // Default language is DE (navigator pinned in setup-jest); the EN case flips it via the
  // injected UI_KIT_INTL instance.

  it('renders toasts pushed through the service', async () => {
    const { fixture } = await render(ToastComponent);
    const svc = fixture.debugElement.injector.get(ToastService);
    svc.show({ text: 'Gespeichert', kind: 'success' });
    fixture.detectChanges();
    const toast = await screen.findByRole('status');
    expect(toast).toHaveTextContent('Gespeichert');
    expect(toast).toHaveClass('toast--success');
  });

  it('removes a toast when dismissed', async () => {
    const { fixture } = await render(ToastComponent);
    const svc = fixture.debugElement.injector.get(ToastService);
    svc.show({ text: 'Weg damit', sticky: true });
    fixture.detectChanges();
    await userEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    fixture.detectChanges();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('localizes the dismiss control label (EN)', async () => {
    const { fixture } = await render(ToastComponent);
    const intl = fixture.debugElement.injector.get(UI_KIT_INTL) as DefaultUiKitIntl;
    intl.setLang('en');
    const svc = fixture.debugElement.injector.get(ToastService);
    svc.show({ text: 'x', sticky: true });
    fixture.detectChanges();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });

  it('shows the action of a toast, and a press closes it with "action"', async () => {
    const { fixture } = await render(ToastComponent);
    const svc = fixture.debugElement.injector.get(ToastService);
    const closed = jest.fn();
    svc.show({
      text: 'Archiviert',
      action: { key: 'action', label: 'Rückgängig' },
      closed: closed,
      sticky: true,
    });
    fixture.detectChanges();
    await userEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    fixture.detectChanges();
    expect(closed).toHaveBeenCalledWith('action');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows an icon action with its label as name and title, and an icon before the message', async () => {
    const { fixture, container } = await render(ToastComponent);
    const svc = fixture.debugElement.injector.get(ToastService);
    const closed = jest.fn();
    svc.show({
      text: 'Neue Version',
      action: { key: 'action', label: 'Neu laden', icon: 'reload' },
      closable: false,
      closed: closed,
      sticky: true,
    });
    svc.show({
      text: 'Keine Verbindung',
      kind: 'error',
      icon: 'cloud-off',
      sticky: true,
      closable: false,
    });
    svc.show({
      text: 'Offline',
      kind: 'error',
      icon: 'cloud-off',
      iconPosition: 'end',
      sticky: true,
      closable: false,
    });
    fixture.detectChanges();
    expect(screen.queryByRole('button', { name: 'Schließen' })).toBeNull();
    const reload = screen.getByRole('button', { name: 'Neu laden' });
    expect(reload).toHaveAttribute('title', 'Neu laden');
    expect(reload).toHaveClass('toast__iconAction');
    expect(container.querySelectorAll('app-icon.toast__icon:not(.toast__icon--end)')).toHaveLength(
      1,
    );
    const end = container.querySelector('app-icon.toast__icon--end') as HTMLElement;
    expect(end.parentElement?.lastElementChild).toBe(end);
    expect(end.previousElementSibling).toHaveTextContent('Offline');
    expect((reload.firstElementChild as HTMLElement).style.getPropertyValue('--icon-size')).toBe(
      '18px',
    );
    await userEvent.click(reload);
    expect(closed).toHaveBeenCalledWith('action');
  });
});

describe('ToastComponent on a phone (spec 000562, 000564, 000565)', () => {
  let restore: () => void;
  beforeEach(() => (restore = matchOnly(MEDIA.phone)));
  afterEach(() => restore());

  function pointer(type: string, clientY: number): MouseEvent {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY });
    Object.defineProperty(event, 'pointerId', { value: 1 });
    return event;
  }

  async function phoneToast(message = 'Gespeichert') {
    const { fixture } = await render(ToastComponent);
    const svc = fixture.debugElement.injector.get(ToastService);
    svc.show({ text: message, kind: 'success', sticky: true });
    fixture.detectChanges();
    return { fixture, svc, toast: await screen.findByRole('status') };
  }

  it('shows only the newest toast', async () => {
    const { fixture, svc } = await phoneToast('Erste');
    svc.show({ text: 'Zweite', sticky: true });
    fixture.detectChanges();
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('Zweite');
    expect(svc.toasts()).toHaveLength(2);
  });

  it('shows the icon of the variant in the tile', async () => {
    const { toast } = await phoneToast();
    expect(toast.querySelector('.toast__tile app-icon')).toBeTruthy();
    expect(toast.querySelector('.toast__tile')).toHaveAttribute('aria-hidden', 'true');
  });

  it('closes the toast on a swipe up', async () => {
    const { fixture, toast } = await phoneToast();
    toast.dispatchEvent(pointer('pointerdown', 100));
    toast.dispatchEvent(pointer('pointermove', 80));
    expect(toast.style.transform).toBe('translateY(-20px)');
    toast.dispatchEvent(pointer('pointerup', 100 - TOAST_SWIPE_CLOSE_PX));
    expect(toast.style.visibility).toBe('hidden');
    expect(toast.style.opacity).toBe('0');
    fixture.detectChanges();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('lets a short swipe and a swipe down go back', async () => {
    const { fixture, toast } = await phoneToast();
    toast.dispatchEvent(pointer('pointerdown', 100));
    toast.dispatchEvent(pointer('pointermove', 140));
    expect(toast.style.transform).toBe('');
    toast.dispatchEvent(pointer('pointermove', 90));
    toast.dispatchEvent(pointer('pointerup', 90));
    fixture.detectChanges();
    expect(toast.style.transform).toBe('');
    expect(screen.getByRole('status')).toBe(toast);
    toast.dispatchEvent(pointer('pointerdown', 100));
    toast.dispatchEvent(pointer('pointermove', 80));
    toast.dispatchEvent(pointer('pointercancel', 80));
    fixture.detectChanges();
    expect(toast.style.transform).toBe('');
    expect(screen.getByRole('status')).toBe(toast);
  });

  it('closes a toast that is far up when the system takes the gesture', async () => {
    const { fixture, toast } = await phoneToast();
    toast.dispatchEvent(pointer('pointerdown', 100));
    toast.dispatchEvent(pointer('pointermove', 100 - TOAST_SWIPE_CLOSE_PX - 10));
    toast.dispatchEvent(pointer('pointercancel', 0));
    fixture.detectChanges();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('ends the swipe when the browser sends the move and the release to another element', async () => {
    const { fixture, toast } = await phoneToast();
    toast.dispatchEvent(pointer('pointerdown', 100));
    document.body.dispatchEvent(pointer('pointermove', 30));
    expect(toast.style.transform).toBe('translateY(-70px)');
    document.body.dispatchEvent(pointer('pointerup', 30));
    fixture.detectChanges();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('keeps a tap on the action a click', async () => {
    const { fixture } = await render(ToastComponent);
    const svc = fixture.debugElement.injector.get(ToastService);
    const closed = jest.fn();
    svc.show({
      text: 'Archiviert',
      action: { key: 'action', label: 'Rückgängig', icon: 'undo' },
      closed: closed,
      sticky: true,
    });
    fixture.detectChanges();
    const button = await screen.findByRole('button', { name: 'Rückgängig' });
    button.dispatchEvent(pointer('pointerdown', 100));
    button.dispatchEvent(pointer('pointerup', 100));
    await userEvent.click(button);
    expect(closed).toHaveBeenCalledWith('action');
  });
});

describe('ToastComponent on a wide screen', () => {
  let restore: () => void;
  beforeEach(() => (restore = matchOnly(MEDIA.notPhone)));
  afterEach(() => restore());

  it('keeps the whole stack and takes no swipe', async () => {
    const { fixture } = await render(ToastComponent);
    const svc = fixture.debugElement.injector.get(ToastService);
    svc.show({ text: 'Erste', sticky: true });
    svc.show({ text: 'Zweite', sticky: true });
    fixture.detectChanges();
    const toasts = await screen.findAllByRole('status');
    expect(toasts).toHaveLength(2);
    const down = new MouseEvent('pointerdown', { bubbles: true, clientY: 100 });
    const up = new MouseEvent('pointerup', { bubbles: true, clientY: 0 });
    toasts[0].dispatchEvent(down);
    toasts[0].dispatchEvent(up);
    fixture.detectChanges();
    expect(screen.getAllByRole('status')).toHaveLength(2);
  });
});
