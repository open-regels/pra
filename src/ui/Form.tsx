import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useFontFamilies } from './fonts';
import { Icon } from './Icon';
import { Text } from './Text';
import { color, layout, radius, role } from './tokens';

/** Search field of the Figma dashboard: pill-shaped, navy border, search icon. */
export function SearchField(props: TextInputProps) {
  const fonts = useFontFamilies();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.search, focused && styles.searchFocused]}>
      <Icon name="search" size={24} />
      <TextInput
        placeholderTextColor={role.placeholder}
        returnKeyType="search"
        accessibilityLabel={typeof props.placeholder === 'string' ? props.placeholder : undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.searchInput, fonts.regular]}
        {...props}
      />
    </View>
  );
}

/** Single choice between a few options, as pill badges (2024 FormSelectionButtons). */
export function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.chips}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(o.value)}
            style={[styles.chip, selected && styles.chipSelected]}
          >
            <Text variant="smallBold" color={selected ? color.white : role.heading}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: radius.input,
    borderWidth: 1.5,
    borderColor: role.heading,
    backgroundColor: role.surface,
    paddingHorizontal: 12,
  },
  searchFocused: { borderWidth: 2, borderColor: color.gray950 },
  searchInput: { flex: 1, fontSize: 16, color: color.gray950, paddingVertical: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: layout.minTouch - 8,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: radius.card,
    backgroundColor: color.primary100,
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: role.accent },
});

/** Labelled text field (2024 FormField + Textbox: label above, radius 20, grey border). */
export function TextField({ label, ...props }: TextInputProps & { label: string }) {
  const fonts = useFontFamilies();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Text variant="bodyBold">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={role.placeholder}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[fieldStyles.input, focused && fieldStyles.focused, fonts.regular]}
        {...props}
      />
    </View>
  );
}

const fieldStyles = StyleSheet.create({
  input: {
    minHeight: 48,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: role.formBorder,
    backgroundColor: role.surface,
    paddingHorizontal: 16,
    fontSize: 16,
    color: color.gray950,
  },
  focused: { borderWidth: 2, borderColor: color.gray950 },
});
