import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '@/constants/theme';

interface Props {
  title: string;
  subtitle?: string;
  rightLabel?: string;
  onRightPress?: () => void;
}

export default function AppHeader({ title, subtitle, rightLabel, onRightPress }: Props) {
  return (
    <LinearGradient colors={[colors.navy, '#13306B']} style={styles.container}>
      <View>
        <Text style={styles.brand}>PNPE</Text>
        <Text style={styles.title}>{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {!!rightLabel && (
        <Pressable style={styles.button} onPress={onRightPress}>
          <Text style={styles.buttonText}>{rightLabel}</Text>
        </Pressable>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 18,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: { color: '#9CC3FF', fontSize: 12, fontWeight: '700', letterSpacing: 1.8 },
  title: { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 4 },
  subtitle: { color: '#D8E5FF', marginTop: 6, maxWidth: 260 },
  button: {
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  buttonText: { color: colors.navy, fontWeight: '800' },
});
