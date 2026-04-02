import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, shadows } from '@/constants/theme';

export default function SectionCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 22,
    padding: 18,
    ...shadows.card,
  },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  subtitle: { color: colors.muted, marginTop: 4 },
  content: { marginTop: 14 },
});
