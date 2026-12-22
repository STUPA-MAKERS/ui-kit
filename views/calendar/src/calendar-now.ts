import { InjectionToken } from '@angular/core';

/** The clock of the calendar ("today"). A spec replaces it with a fixed time. */
export const CALENDAR_NOW = new InjectionToken<() => Date>('CALENDAR_NOW', {
  providedIn: 'root',
  factory: () => () => new Date(),
});
