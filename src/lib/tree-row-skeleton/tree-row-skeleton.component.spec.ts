import { render } from '@testing-library/angular';
import { runAxe } from '../../../testing/a11y';
import { TreeRowSkeletonComponent } from './tree-row-skeleton.component';

describe('TreeRowSkeletonComponent', () => {
  it('indents by its depth, sizes the name bar and is hidden from the accessibility tree', async () => {
    const { container } = await render(`<app-tree-row-skeleton [depth]="2" [width]="40" />`, {
      imports: [TreeRowSkeletonComponent],
    });
    const host = container.querySelector('app-tree-row-skeleton') as HTMLElement;
    expect(host.getAttribute('aria-hidden')).toBe('true');
    expect(host.style.getPropertyValue('--tn-depth')).toBe('2');
    expect((host.querySelector('.trs__name .skel-text') as HTMLElement).style.width).toBe('40%');
    expect(host.querySelector('.trs__bar')).toBeNull();
    expect(await runAxe(container)).toHaveNoViolations();
  });

  it('draws the usage bar on request', async () => {
    const { container } = await render(`<app-tree-row-skeleton [bar]="true" />`, {
      imports: [TreeRowSkeletonComponent],
    });
    expect(container.querySelector('.trs__bar')).not.toBeNull();
  });
});
