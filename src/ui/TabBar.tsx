import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { color, layout, role, shadow } from './tokens';

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/**
 * Bottom navigation of the 2024 design: white bar, icons only, and the selected tab marked
 * by a 3 px violet line on top plus its label underneath the icon.
 */
export function TabBar({ state, descriptors, navigateToTab, insets }: BottomTabBarProps) {
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom - 8, 8) }]}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const selected = state.index === index;
        const label = typeof options.title === 'string' ? options.title : route.name;
        const icon = (options as { tabIcon?: IconName }).tabIcon ?? 'circle';
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
            onPress={() => navigateToTab(route.key)}
            style={styles.item}
          >
            <View style={[styles.indicator, selected && styles.indicatorOn]} />
            <Icon name={icon} size={24} color={role.heading} />
            <Text variant="tab" numberOfLines={1} style={[styles.label, !selected && styles.hidden]}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    backgroundColor: color.white,
    minHeight: layout.tabBarHeight,
    ...shadow.tabBar,
  },
  item: { width: 88, alignItems: 'center', paddingBottom: 6, gap: 4 },
  indicator: { alignSelf: 'stretch', height: 3, marginHorizontal: 12, marginBottom: 10, backgroundColor: 'transparent' },
  indicatorOn: { backgroundColor: role.accent },
  label: { textAlign: 'center' },
  // Keep the space so icons do not jump; the label shows only on the selected tab.
  hidden: { opacity: 0 },
});
