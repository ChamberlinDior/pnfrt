import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/constants/theme';

export default function ListEmpty({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.box}>
      <Text style={styles.title}>{title}</Text>
      {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: '#EEF4FF',
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: '#B9CCF5',
    padding: 18,
    borderRadius: 16,
  },
  title: { color: colors.text, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: colors.muted, marginTop: 6, textAlign: 'center' },
});
