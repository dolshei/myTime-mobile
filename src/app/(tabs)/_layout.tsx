import { Redirect, Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, Text } from 'react-native';

import { AlertSync } from '@/components/alert-sync';
import { LoadState } from '@/components/load-state';
import { colors } from '@/constants/theme';
import { useMe } from '@/lib/queries';

const tabs: { name: string; title: string; icon: SymbolViewProps['name'] }[] = [
  { name: 'index', title: '오늘', icon: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' } },
  { name: 'week', title: '주간', icon: { ios: 'rectangle.split.3x1', android: 'view_week', web: 'view_week' } },
  { name: 'todos', title: '할 일', icon: { ios: 'checklist', android: 'checklist', web: 'checklist' } },
  { name: 'report', title: '리포트', icon: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' } },
];

export default function TabLayout() {
  const me = useMe();
  if (!me.data) {
    return <LoadState error={me.error} retry={me.refetch} />;
  }
  if (!me.data.onboarded) {
    return <Redirect href="/setup" />;
  }
  return (
    <>
      <AlertSync me={me.data} />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.ink,
          tabBarInactiveTintColor: colors.sub,
          tabBarStyle: { backgroundColor: colors.paper, borderTopColor: colors.line },
        }}>
        {tabs.map(({ name, title, icon }) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              // 정하지 않으면 화면 읽기 기능이 아이콘 이름까지 읽는다.
              tabBarAccessibilityLabel: title,
              tabBarIcon: ({ color }) => <SymbolView name={icon} tintColor={color} size={20} />,
              tabBarLabel: ({ focused, color }) => (
                <Text style={[styles.label, { color }, focused && styles.focused]}>{title}</Text>
              ),
            }}
          />
        ))}
      </Tabs>
    </>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 11, lineHeight: 15, fontWeight: '500', paddingHorizontal: 6 },
  focused: { fontWeight: '700', backgroundColor: colors.fixed },
});
