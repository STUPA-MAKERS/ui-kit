# The kit as a framework

This page gives the overview. The binding rules are the specs in `specs/style/framework/`; each
section names them.

## Goal

An app is configuration, adapters and routes. Everything a person sees comes from the kit: the
shell, the screens, the controls and the domain views. An app has no stylesheet (spec 002205), so all
apps have the same structure, look and UI and UX features (spec 002200, 002206).

## Layers (spec 002214, 002215)

```mermaid
flowchart BT
  core["core: tokens, primitives, overlays, patterns, shared types"]
  md["/markdown-view · /markdown-editor · /pwa"]
  shell["/shell: frame, nav, menus, display settings, palette, provideFramework"]
  screens["/screens: list/detail, detail, form, wizard, settings, board, calendar, graph, editor, public, status"]
  views["/views/&lt;domain&gt;: graph, calendar, board, protocol, voting, meeting, chat, flow-editor, form-editor, plan-table, activity"]
  testing["/testing: fixtures, harnesses, axe"]
  md --> core
  shell --> core
  shell --> md
  screens --> core
  screens --> md
  views --> screens
  views --> md
  views --> core
  testing -.-> views
```

An arrow points to the layer that is imported. A view never imports another view.

## What an app writes

```mermaid
flowchart LR
  api["App API"] --> adapter["adapter (pure, tested in the app)"]
  adapter -->|"view model, LoadState"| screen["kit screen / view"]
  screen -->|"outputs: action key, change, move"| page["page wiring (one component per route)"]
  page --> api
  cfg["provideFramework(): brand, nav, menus, languages, texts, ports"] --> shell["kit shell"]
```

- **Config** (spec 002207, 002225, 002226): one `provideFramework()` with brand, navigation, menus,
  languages, text overrides and the ports `session`, `search`, `avatar`, `navMarks`,
  `upload`, `live`.
- **Routes** (spec 002224): `listDetailRoutes()` and `screenRoute()` set the title, the motion and the
  focus.
- **Page wiring** (spec 002200, 002217): one component per route. Its template is one screen with data
  bindings and slots that hold only kit components.
- **Adapters** (spec 002204, 002228): pure functions from the API data to the view models of the kit.

## How a screen is filled (spec 002216, 002217, 002218, 002219, 002220, 002221)

- The frame is data: `ScreenHead`, `Action[]`, `ScreenTab[]`, `FilterDef[]`, `SortDef[]`,
  `ListRow[]`, `LoadState<T>`.
- The content of a region is a slot: `<ng-template screenTab="history">…</ng-template>`.
- An action says what it is (`kind`) and how important it is (`priority`). The kit puts it into
  the head group, the ⋮ menu, a FAB or the phone menu, and asks its confirm question.
- The kit holds UI state (open sheet, tab, scroll, selection, drag, draft). The app holds the
  data; the kit emits changes and follows the inputs.
- The list/detail screen keeps the open row, the search, the filters, the sort and the tab in the
  URL.

## Forms (spec 002222)

`app-form` renders a `FormDef`: sections and fields of fixed kinds. The app computes visibility
and the disabled state and gives the server errors by field key. A wizard uses the sections as
steps.

## Domain views (spec 002203, 002227)

Each view has a contract spec (inputs, outputs, texts, states) before it is built. The first
contracts are in (spec 002227).

## Texts and themes (spec 002208, 002223, 002207)

Content texts come from the app through inputs. Control texts have `kit.*` keys with DE and EN,
and an app overrides them through `provideFramework()`, also from its admin page for UI texts.
The kit owns the light and dark themes and the accessibility modes; an app sets only the accent
colour and the logos.

## Tests and the showcase (spec 002209, 002228, 002229)

The kit tests every component with the fixtures of `/testing` in the themes and in very high
contrast, and shows every screen and view in the showcase. An app tests its adapters and its
route wiring. A change of a public kit API ships with the pull request of every consumer.

## Migration (spec 002210, 002211, 002213)

The specs of look and behaviour moved from STUPA-Workflow to `specs/requirements/` with their
numbers; a mixed spec was split into a kit spec and an app spec that names it. The style lines of an app may
only fall until they reach zero (spec 002213). The order: shell config and screens on every page
first, then the domain views one by one, then the Spec-Explorer as the second app.

## Contracts

| Part | Specs |
| --- | --- |
| Shared types | (spec 002230) `ScreenHead`, (spec 002231) `Action`, (spec 002232) `ListRow`, (spec 002233) `FilterDef`/`SortDef`/`SearchDef`, (spec 002234) `LoadState`, (spec 002235) `ScreenTab`, (spec 002236) `RouteLink` |
| Screens | (spec 002240) list/detail, (spec 002241) detail, (spec 002242) form, (spec 002243) wizard, (spec 002244) settings, (spec 002245) public, (spec 002246) status, (spec 002247) board, (spec 002248) calendar, (spec 002249) graph, (spec 002250) editor |
| Overlays | (spec 002251) dialog, (spec 002252) sheets, (spec 002253) toasts |
| Forms | (spec 002255) `FormDef`/`FieldDef`, (spec 002256) form behaviour |
| Shell | (spec 002260) `FrameworkConfig`, (spec 002261) `FrameworkPorts`, (spec 002262) route helpers, (spec 002263) frames, (spec 002264) menus |
| Views | (spec 002270) graph, (spec 002271) board, (spec 002272) calendar, (spec 002273) protocol, (spec 002274) voting, (spec 002275) meeting, (spec 002276) chat, (spec 002277) flow editor, (spec 002278) form editor, (spec 002279) plan table, (spec 002280) activity |

## Example: the Anträge list after the move

Route (spec 002262):

```ts
listDetailRoutes({
  path: 'applications', title: 'applications.list.title',
  list: ApplicationsListPage, detail: ApplicationDetailPage,
});
```

Page wiring (spec 002200, 002240): the whole template of the list page.

```html
<app-list-detail-screen
  [head]="{ title: 'applications.list.title' | t }"
  [rows]="rows()" [search]="search()" [filters]="filters()" [sort]="sort()"
  [actions]="actions()" [selection]="selection()" [none]="none()"
  (query)="query.set($event)" (action)="onAction($event)" (more)="more()" />
```

Adapter (spec 002204): pure and tested in the app.

```ts
export const toRow = (a: ApplicationSummary, t: Translate): ListRow => ({
  id: a.id,
  title: a.title,
  meta: [a.number, a.applicantName, formatMoney(a.requested)],
  status: { label: t(`status.${a.state}`), kind: statusKind(a.state) },
});
```

Actions (spec 002231): the app gives only what and how important.

```ts
actions = computed<Action[]>(() => [
  { key: 'apply', label: t('applications.apply'), icon: 'form', kind: 'main', priority: 'fab' },
  { key: 'capture', label: t('applications.capture'), icon: 'add', priority: 'fab' },
  { key: 'export', label: t('applications.export'), icon: 'download', group: 'export' },
]);
```

The page has no `.scss` file, no class and no layout element. Today the same page is about 600
lines of template and SCSS.
