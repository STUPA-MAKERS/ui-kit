/*
 * The calendar types of STUPA-Workflow that the calendar views read, with the same fields, so
 * the app passes its API objects as they are (S/framework/views/002272).
 */

import type { IconName } from '@stupa-makers/ui-kit';

export type Uuid = string;

/**
 * The kinds of entries. The page counts an Event to the Termine. `plain` is a span of an app
 * that is none of the others, for example an absence: it has no icon and no kind text unless
 * its look gives them, and it counts to no kind of the filter "Art" (003651).
 */
export type EntryKind = 'meeting' | 'card' | 'event' | 'appointment' | 'external' | 'plain';

/** The kinds that the kit names and draws an icon for. */
export type NamedKind = Exclude<EntryKind, 'plain'>;

/** The tones of a look, of a delta and of a state. */
export type CalendarTone = 'accent' | 'warn' | 'neutral';

/** The own look of an entry (003651). */
export interface EntryLook {
  /** The fill of the bar, the block and the chip. Default neutral. */
  readonly tone?: CalendarTone;
  /** A dashed edge and no fill. */
  readonly pending?: boolean;
  /** A bar in the month grid also for one day. */
  readonly band?: boolean;
  /** In place of the icon of the kind; null: no icon. */
  readonly icon?: IconName | null;
  /** In place of the text of the kind. */
  readonly kindText?: string;
}

/** The summary of a day: data of the app, the views write no text of their own (003650). */
export interface DaySummary {
  /** ISO date. */
  readonly day: string;
  /** The large value, for example "8:30". */
  readonly value: string;
  /** Its name for a screen reader, for example "Ist". */
  readonly valueLabel: string;
  /** 0 to 1: the filled part of the bar; null: no bar. */
  readonly ratio: number | null;
  /** For example "8:00"; empty: no target line. */
  readonly target: string;
  /** Shown before the target, for example "Soll". */
  readonly targetLabel: string;
  /** For example "+0:30"; empty: none. */
  readonly delta: string;
  /** Its name for a screen reader. */
  readonly deltaLabel: string;
  readonly deltaTone: CalendarTone;
  readonly marks: readonly { readonly icon: IconName; readonly label: string }[];
  /** A name of the day, for example a free day; empty: none. */
  readonly note: string;
  /** The day has the second surface. */
  readonly off: boolean;
}

/** The answers of an invited person, in the order of the answer control. */
export type AnswerKey = 'accept' | 'tentative' | 'decline';

/** One entry of the Kalender. A time is `HH:MM:SS`, and null for an all-day entry. */
export interface CalendarEntry {
  readonly kind: EntryKind;
  readonly id: Uuid;
  readonly title: string;
  readonly startsOn: string;
  readonly endsOn: string;
  readonly startTime: string | null;
  readonly endTime: string | null;
  readonly place: string | null;
  /** The Gremium of a meeting, the board of a card, the first Gremium of a Termin, the calendar. */
  readonly source: string | null;
  readonly gremiumIds: readonly Uuid[];
  /** A card assigned to the caller, a Termin that the caller created or is invited to. */
  readonly mine: boolean;
  readonly myAnswer: AnswerKey | null;
  /** The own look of the entry; without it the entry looks as its kind does (003651). */
  readonly look?: EntryLook;
}

/** An entry of an external calendar. */
export interface ExternalEntry {
  readonly id: Uuid;
  readonly title: string;
  readonly startsOn: string;
  readonly endsOn: string;
  readonly startTime: string | null;
  readonly endTime: string | null;
  readonly place: string | null;
  readonly description: string | null;
  readonly calendar: string;
}

/** The public fields of a Termin. */
export interface PublicAppointment {
  readonly id: Uuid;
  readonly title: string;
  readonly startsOn: string;
  readonly endsOn: string;
  readonly startTime: string | null;
  readonly endTime: string | null;
  readonly place: string | null;
  readonly description: string | null;
}

/** The public fields of a meeting. `tops` holds the titles of the TOPs that are not internal. */
export interface PublicMeeting {
  readonly id: Uuid;
  readonly title: string;
  readonly day: string;
  readonly startTime: string | null;
  readonly endTime: string | null;
  readonly gremium: string;
  readonly tops: readonly string[];
  /** The public protocol of the meeting, when it exists. */
  readonly protocolId: Uuid | null;
}
