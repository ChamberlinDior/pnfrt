import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, shadows } from '@/constants/theme';

export default function MetricCard({ label, value, accent }: { label: string; value: string | number; accent?: string }) {
  return (
    <View style={[styles.card, { borderTopColor: accent || colors.royal }]}>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    minWidth: 150,
    borderTopWidth: 4,
    ...shadows.card,
  },
  value: { fontSize: 24, fontWeight: '800', color: colors.text },
  label: { marginTop: 8, color: colors.muted, fontWeight: '600' },
});
