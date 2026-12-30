import { describe, expect, it } from 'vitest';

import { broaderOf, featuredLifeEvents, groupLifeEvents, narrowerOf, servicesOfLifeEvent, servicesOfTheme } from '../src/domain/content/catalogue';
import type { LifeEventScheme, ServiceCatalog, ThemeScheme } from '../src/domain/content/types';
import { CONTENT as SEED } from './helpers/content';

const themes = (SEED['themes/index.nl.json'] as ThemeScheme).concepts;
const events = (SEED['life-events/index.nl.json'] as LifeEventScheme).concepts;
const PENSION = 'https://open-regels.github.io/pra/content/life-events/met-pensioen';
// The repository's services name no life events yet: the PA is given its old one here.
const services = (SEED['services/index.nl.json'] as ServiceCatalog).services.map((s) => (s.identifier === 'loonheffingen-pa' ? { ...s, lifeEvents: [PENSION] } : s));
const byId = (identifier: string) => events.find((e) => e.identifier === identifier)!;
const theme = (identifier: string) => themes.find((t) => t.identifier === identifier)!;

describe('catalogue: themes and life events', () => {
  it('a theme lists the services that name it', () => {
    expect(servicesOfTheme(services, theme('overheidsfinancien')).map((s) => s.identifier)).toContain('loonheffingen-pa');
    expect(servicesOfTheme(services, theme('verkeer'))).toEqual([]);
  });

  it("an EU life event lists the services of the Dutch ones under it", () => {
    const ret = byId('ret');
    expect(narrowerOf(events, ret).map((e) => e.identifier)).toEqual(['met-pensioen']);
    expect(servicesOfLifeEvent(services, events, ret).map((s) => s.identifier)).toEqual(['loonheffingen-pa']);
    expect(servicesOfLifeEvent(services, events, byId('met-pensioen')).map((s) => s.identifier)).toEqual(['loonheffingen-pa']);
    expect(broaderOf(events, byId('met-pensioen'))?.identifier).toBe('ret');
  });

  it('groups: all 13 EU life events, then the Dutch ones under none of them', () => {
    const { groups, others } = groupLifeEvents(events);
    expect(groups).toHaveLength(13);
    expect(groups.find((g) => g.event.identifier === 'crs')!.narrower.map((e) => e.identifier)).toContain('trouwen');
    expect(groups.find((g) => g.event.identifier === 'gms')!.narrower).toEqual([]);
    expect(others.map((e) => e.identifier).sort()).toEqual(['18-jaar-worden', 'eigen-overlijden', 'kamer-verhuren', 'rondkomen', 'schulden', 'woning-verhuren']);
    // Every life event appears exactly once.
    const shown = [...groups.flatMap((g) => [g.event, ...g.narrower]), ...others].map((e) => e.id);
    expect(shown.sort()).toEqual(events.map((e) => e.id).sort());
  });

  it('three life events are highlighted, each with a description', () => {
    const featured = featuredLifeEvents(events);
    expect(featured.map((e) => e.identifier)).toEqual(['kind-krijgen', '18-jaar-worden', 'met-pensioen']);
    for (const e of featured) expect(e.description).toBeTruthy();
  });
});
