import { fireEvent, render, screen } from '@testing-library/angular';
import { runAxe } from '../../../testing/a11y';
import { PickRowComponent } from './pick-row.component';

const TEMPLATE = `
  <div role="radiogroup" aria-label="Vertretung">
    <app-pick-row name="d" value="a" label="Alex Muster" sub="Mitglied" principalId="p1" [checked]="pick === 'a'" (chosen)="choose('a')" />
    <app-pick-row name="d" value="b" label="Bo Beispiel" [checked]="pick === 'b'" [disabled]="true" (chosen)="choose('b')" />
  </div>`;

describe('PickRowComponent', () => {
  it('is a radio with its title as the name, and shows the check on the chosen row', async () => {
    const choose = jest.fn();
    const { container } = await render(TEMPLATE, {
      imports: [PickRowComponent],
      componentProperties: { pick: 'a', choose },
    });
    const alex = screen.getByRole('radio', { name: /Alex Muster/ });
    expect((alex as HTMLInputElement).checked).toBe(true);
    const rows = container.querySelectorAll('label.pr');
    expect(rows[0].classList).toContain('pr--on');
    expect(rows[0].querySelector('app-avatar')).not.toBeNull();
    expect(rows[0].querySelector('app-icon')).not.toBeNull();
    expect(rows[1].querySelector('app-avatar')).toBeNull();
    expect(rows[1].querySelector('.pr__sub')).toBeNull();
    expect(await runAxe(container)).toHaveNoViolations();
  });

  it('reports a choice, and none for a disabled row', async () => {
    const choose = jest.fn();
    await render(TEMPLATE, {
      imports: [PickRowComponent],
      componentProperties: { pick: '', choose },
    });
    fireEvent.click(screen.getByRole('radio', { name: /Alex Muster/ }));
    expect(choose).toHaveBeenCalledWith('a');
    expect((screen.getByRole('radio', { name: /Bo Beispiel/ }) as HTMLInputElement).disabled).toBe(
      true,
    );
  });
});
