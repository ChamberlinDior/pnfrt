import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colors } from '@/constants/theme';

export default function PrimaryButton({ label, onPress, loading, variant = 'filled' }: { label: string; onPress: () => void; loading?: boolean; variant?: 'filled' | 'outline'; }) {
  return (
    <Pressable onPress={onPress} style={[styles.button, variant === 'outline' ? styles.outline : styles.filled]}>
      {loading ? <ActivityIndicator color={variant === 'outline' ? colors.royal : '#fff'} /> : <Text style={[styles.text, variant === 'outline' ? styles.outlineText : styles.filledText]}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  filled: { backgroundColor: colors.royal },
  outline: { borderWidth: 1.5, borderColor: colors.royal, backgroundColor: '#fff' },
  text: { fontWeight: '800', fontSize: 15 },
  filledText: { color: '#fff' },
  outlineText: { color: colors.royal },
});
