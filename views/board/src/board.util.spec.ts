import { BOARD_ICON, LINK_ICON, linkTitle } from './board.util';

describe('BOARD_ICON', () => {
  /** (spec 003131): a team board shows the icon of the tab Teams, not the Gremium icon. */
  it('gives a team board the teams icon', () => {
    expect(BOARD_ICON.team).toBe('network');
    expect(BOARD_ICON).toEqual({ personal: 'user', team: 'network', free: 'kanban', permission: 'ticket' });
  });
});

describe('linkTitle', () => {
  const t = (key: string, params?: Record<string, unknown>): string =>
    params ? `${key}:${String(params['kind'])}` : key;

  /** (spec github.com/STUPA-MAKERS/STUPA-Workflow:003257): a cloud that does not answer, and no access. */
  it('names an unreachable and a hidden Nextcloud file by its kind', () => {
    expect(LINK_ICON.nextcloud).toBe('cloud');
    expect(linkTitle({ kind: 'nextcloud', accessible: false, title: null, unavailable: true }, t)).toBe(
      'todos.link.unavailable:todos.linkKind.nextcloud',
    );
    expect(linkTitle({ kind: 'nextcloud', accessible: false, title: null }, t)).toBe(
      'todos.link.noAccess:todos.linkKind.nextcloud',
    );
    expect(linkTitle({ kind: 'nextcloud', accessible: true, title: 'Plan.pdf' }, t)).toBe('Plan.pdf');
  });
});
