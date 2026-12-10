import { BOARD_ICON, LINK_ICON, LINK_KIND_LABEL, linkTitle } from './board.util';

describe('BOARD_ICON', () => {
  /** (spec 003131): a team board shows the icon of the tab Teams, not the Gremium icon. */
  it('gives a team board the teams icon', () => {
    expect(BOARD_ICON.team).toBe('network');
    expect(BOARD_ICON).toEqual({ personal: 'user', team: 'network', free: 'kanban' });
  });
});

describe('linkTitle', () => {
  const t = (key: string, params?: Record<string, unknown>): string =>
    params ? `${key}:${String(params['kind'])}` : key;

  /** A cloud that does not answer, and no access (app spec 003257). */
  it('names an unreachable and a hidden Nextcloud file by its kind', () => {
    expect(LINK_ICON.nextcloud).toBe('cloud');
    expect(LINK_ICON.document).toBe('form');
    expect(linkTitle({ kind: 'nextcloud', accessible: false, title: null, unavailable: true }, t)).toBe(
      'todos.link.unavailable:todos.linkKind.nextcloud',
    );
    expect(linkTitle({ kind: 'nextcloud', accessible: false, title: null }, t)).toBe(
      'todos.link.noAccess:todos.linkKind.nextcloud',
    );
    expect(linkTitle({ kind: 'nextcloud', accessible: true, title: 'Plan.pdf' }, t)).toBe('Plan.pdf');
  });

  /** A web address with its kind name and icon (app spec 003390). */
  it('names a web address by its title', () => {
    expect(LINK_ICON.url).toBe('globe');
    expect(LINK_KIND_LABEL.url).toBe('todos.linkKind.url');
    expect(linkTitle({ kind: 'url', accessible: true, title: 'Wiki' }, t)).toBe('Wiki');
  });
});
