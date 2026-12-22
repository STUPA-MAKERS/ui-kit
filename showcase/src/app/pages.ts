import type { Routes } from '@angular/router';
import { listDetailRoutes, provideFramework, screenRoute } from '@stupa-makers/ui-kit/shell';

import { demoConfig } from './demo/demo-config';
import { CalendarScreenPage, CalendarSumsPage } from './pages/calendar.page';
import {
  DemoAboutPage,
  DemoStatusPage,
  DemoOverlaysPage,
  DemoApplyPage,
  DemoSettingsListPage,
  DemoSettingsPage,
  DemoPublicListPage,
  DemoDetailPage,
  DemoEditPage,
  DemoFormPage,
  DemoFrame,
  DemoListPage,
  DemoStartPage,
} from './demo/demo-pages';

/** One showcase page: the route path and the title in the page list. */
export interface ShowcasePage {
  readonly path: string;
  readonly title: string;
}

export const SHOWCASE_PAGES: readonly ShowcasePage[] = [
  { path: 'actions', title: 'Aktionen' },
  { path: 'calendar-rows', title: 'Kalender: Zeilen' },
  { path: 'calendar-month', title: 'Kalender: Monat mit Summen' },
  { path: 'calendar-week', title: 'Kalender: Woche mit Summen' },
  { path: 'demo/calendar', title: 'Kalender-Screen' },
  { path: 'demo/working-time', title: 'Kalender-Screen mit Summen' },
  { path: 'demo', title: 'Framework-Shell' },
];

export const SHOWCASE_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'actions' },
  {
    path: 'actions',
    loadComponent: () => import('./pages/actions.page').then((m) => m.ActionsPage),
  },
  {
    path: 'calendar-rows',
    loadComponent: () => import('./pages/calendar.page').then((m) => m.CalendarRowsPage),
  },
  {
    path: 'calendar-month',
    loadComponent: () => import('./pages/calendar.page').then((m) => m.CalendarMonthPage),
  },
  {
    path: 'calendar-week',
    loadComponent: () => import('./pages/calendar.page').then((m) => m.CalendarWeekPage),
  },
  {
    path: 'demo',
    component: DemoFrame,
    providers: [provideFramework(demoConfig())],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'start' },
      screenRoute({ path: 'start', title: 'Start', component: DemoStartPage }),
      listDetailRoutes({
        path: 'applications',
        title: 'Anträge',
        list: DemoListPage,
        detail: DemoDetailPage,
        children: [{ path: ':id/edit', component: DemoEditPage }],
        none: {
          icon: 'file',
          heading: 'Antrag wählen',
          emptyHeading: 'Keine Anträge',
        },
      }),
      screenRoute({ path: 'form', title: 'Formular', component: DemoFormPage }),
      screenRoute({ path: 'calendar', title: 'Kalender', component: CalendarScreenPage }),
      screenRoute({ path: 'working-time', title: 'Arbeitszeit', component: CalendarSumsPage }),
      screenRoute({ path: 'apply', title: 'Antrag stellen', component: DemoApplyPage }),
      listDetailRoutes({
        path: 'settings',
        title: 'Einstellungen',
        list: DemoSettingsListPage,
        detail: DemoSettingsPage,
        none: { icon: 'gear', heading: 'Einstellung wählen', emptyHeading: 'Keine Einstellungen' },
      }),
      screenRoute({
        path: 'protocols',
        title: 'Öffentliche Protokolle',
        component: DemoPublicListPage,
        frame: 'public',
      }),
      screenRoute({
        path: 'about',
        title: 'Über',
        component: DemoAboutPage,
        frame: 'public',
      }),
      screenRoute({ path: 'status/:kind', title: 'Status', component: DemoStatusPage }),
      screenRoute({ path: 'overlays', title: 'Overlays', component: DemoOverlaysPage }),
    ],
  },
];
