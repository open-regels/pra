// Themes, life events and the services under them (plan phase 8a). Pure functions over the
// register's documents, so screens and the assistant group services the same way.

import type { LifeEvent, ServiceSummary, Theme } from './types';

/** The EU life events vocabulary (CPSV-AP 3.2.0). */
export const EU_LIFE_EVENTS = 'http://data.europa.eu/ox8/life-event/';

/** The services a theme groups. */
export const servicesOfTheme = (services: ServiceSummary[], theme: Pick<Theme, 'id'>) =>
  services.filter((s) => s.thematicAreas.includes(theme.id));

/** The life events directly under one (an EU life event's Dutch ones). */
export const narrowerOf = (events: LifeEvent[], event: Pick<LifeEvent, 'id'>) => events.filter((e) => e.broader === event.id);

/** The services of a life event, including those of the life events under it. */
export function servicesOfLifeEvent(services: ServiceSummary[], events: LifeEvent[], event: Pick<LifeEvent, 'id'>) {
  const ids = new Set([event.id, ...narrowerOf(events, event).map((e) => e.id)]);
  return services.filter((s) => s.lifeEvents.some((l) => ids.has(l)));
}

/** The life event this one is part of, if any. */
export const broaderOf = (events: LifeEvent[], event: LifeEvent) => (event.broader ? events.find((e) => e.id === event.broader) : undefined);

export type LifeEventGroup = { event: LifeEvent; narrower: LifeEvent[] };

/**
 * How the overview shows life events: every top-level one (the EU list) with those under it,
 * then the publisher's own that fall under none (`others`).
 */
export function groupLifeEvents(events: LifeEvent[]): { groups: LifeEventGroup[]; others: LifeEvent[] } {
  const isEu = (e: LifeEvent) => e.id.startsWith(EU_LIFE_EVENTS);
  const hasNarrower = (e: LifeEvent) => events.some((n) => n.broader === e.id);
  const groups = events.filter((e) => !e.broader && (isEu(e) || hasNarrower(e))).map((event) => ({ event, narrower: narrowerOf(events, event) }));
  const others = events.filter((e) => !e.broader && !isEu(e) && !hasNarrower(e));
  return { groups, others };
}

export const featuredLifeEvents = (events: LifeEvent[]) => events.filter((e) => e.featured);

export const findByIdentifier = <T extends { identifier: string }>(list: T[], identifier: string) => list.find((x) => x.identifier === identifier);
