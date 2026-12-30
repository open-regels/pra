import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { useFontFamilies } from './fonts';
import { role } from './tokens';

// Type scale of the 2024 design system (voorbeeld.typography): sizes in px, line heights
// converted from percentages (125% / 150%) to absolute values.
const variants = {
  h1: { fontSize: 30, lineHeight: 37.5, bold: true, color: role.heading },
  h2: { fontSize: 24, lineHeight: 30, bold: true, color: role.heading },
  h3: { fontSize: 20, lineHeight: 25, bold: true, color: role.heading },
  h4: { fontSize: 16, lineHeight: 24, bold: true, color: role.heading },
  h5: { fontSize: 14, lineHeight: 21, bold: true, color: role.heading },
  lead: { fontSize: 20, lineHeight: 30, bold: false, color: role.text },
  body: { fontSize: 16, lineHeight: 24, bold: false, color: role.text },
  bodyBold: { fontSize: 16, lineHeight: 24, bold: true, color: role.text },
  small: { fontSize: 14, lineHeight: 21, bold: false, color: role.text },
  smallBold: { fontSize: 14, lineHeight: 21, bold: true, color: role.heading },
  /** Figma: navigation and header labels. */
  label: { fontSize: 14, lineHeight: 16, bold: true, color: role.heading },
  tab: { fontSize: 10, lineHeight: 12, bold: true, color: role.heading },
} as const;

export type TextVariant = keyof typeof variants;

export type TextProps = RNTextProps & { variant?: TextVariant; color?: string; center?: boolean };

const headingLevel: Partial<Record<TextVariant, number>> = { h1: 1, h2: 2, h3: 3, h4: 4, h5: 5 };

export function Text({ variant = 'body', color, center, style, ...rest }: TextProps) {
  const fonts = useFontFamilies();
  const v = variants[variant];
  const base: TextStyle = {
    fontSize: v.fontSize,
    lineHeight: v.lineHeight,
    color: color ?? v.color,
    textAlign: center ? 'center' : undefined,
    ...(v.bold ? fonts.bold : fonts.regular),
  };
  const level = headingLevel[variant];
  return (
    <RNText
      accessibilityRole={level ? 'header' : undefined}
      // Respect the user's text size, but keep layouts usable at the largest sizes.
      maxFontSizeMultiplier={2}
      style={[base, style]}
      {...rest}
    />
  );
}
