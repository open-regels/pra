import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';

import { tablerIcons, type IconName, type SvgShape } from './icons.generated';
import { pictograms } from './proprietary.generated';
import { role } from './tokens';

const ELEMENTS = { path: Path, circle: Circle, rect: Rect, line: Line, polyline: Polyline, polygon: Polygon, ellipse: Ellipse };

const camel = (s: string) => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

function shapes(list: readonly { el: string; [k: string]: string }[], paint: Record<string, string>) {
  return list.map(({ el, ...attrs }, i) => {
    const El = ELEMENTS[el as SvgShape['el']];
    const props = Object.fromEntries(Object.entries(attrs).map(([k, v]) => [camel(k), v]));
    return <El key={i} {...props} {...paint} />;
  });
}

export type { IconName };

/** Functional icon (Tabler, 24 px grid, 2 px stroke; '-filled' variants are solid). */
export function Icon({ name, size = 24, color = role.heading }: { name: IconName; size?: number; color?: string }) {
  const filled = name.endsWith('-filled');
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      {shapes(tablerIcons[name], filled ? { fill: color } : { fill: 'none', stroke: color, strokeWidth: '2', strokeLinecap: 'round', strokeLinejoin: 'round' })}
    </Svg>
  );
}

/** NLDS "toptaak" pictogram (48 px grid), with a Tabler icon when the 2024 set is not available. */
export function Pictogram({
  name,
  fallback,
  size = 32,
  color = role.heading,
}: {
  name: string;
  fallback: IconName;
  size?: number;
  color?: string;
}) {
  const p = pictograms[name];
  if (!p) return <Icon name={fallback} size={size} color={color} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessible={false}>
      {shapes(p, { fill: color })}
    </Svg>
  );
}
