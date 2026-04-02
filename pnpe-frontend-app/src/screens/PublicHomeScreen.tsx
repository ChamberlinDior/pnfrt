import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import AppHeader from '@/components/AppHeader';
import PrimaryButton from '@/components/PrimaryButton';
import SectionCard from '@/components/SectionCard';
import { colors } from '@/constants/theme';
import { RootStackParamList } from '@/navigation/RootNavigator';

export default function PublicHomeScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'PublicHome'>) {
  return (
    <View style={styles.container}>
      <AppHeader
        title="Plateforme PNPE"
        subtitle="Le parcours du demandeur d’emploi est prioritaire. Les agents internes se connectent via le bouton Connexion."
        rightLabel="Connexion"
        onRightPress={() => navigation.navigate('Login')}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <LinearGradient colors={[colors.royal, colors.cyan]} style={styles.hero}>
          <Text style={styles.kicker}>DEMANDEUR D’EMPLOI</Text>
          <Text style={styles.heroTitle}>Commencez votre démarche ici, depuis chez vous ou avec accompagnement en agence.</Text>
          <Text style={styles.heroText}>
            Préinscription, transmission du projet professionnel, orientation conseiller, scan des pièces et suivi jusqu’à l’insertion.
          </Text>
          <View style={styles.heroActions}>
            <PrimaryButton label="Faire ma demande d’emploi" onPress={() => navigation.navigate('PublicPreRegistration')} />
          </View>
        </LinearGradient>

        <SectionCard title="Parcours public" subtitle="Le bouton Demandeur d’emploi domine la plateforme publique.">
          <Text style={styles.paragraph}>1. Préinscription à distance ou en agence.</Text>
          <Text style={styles.paragraph}>2. Téléversement des documents ou orientation vers le pôle scan.</Text>
          <Text style={styles.paragraph}>3. Validation par un conseiller et stabilisation du projet professionnel.</Text>
          <Text style={styles.paragraph}>4. Attribution du numéro et plan d’action de réinsertion.</Text>
        </SectionCard>

        <SectionCard title="Espace interne PNPE" subtitle="Conseiller, accueil, pôle scan, gestionnaire, responsable d’antenne, DG.">
          <Text style={styles.paragraph}>Chaque profil se connecte avec ses droits et son menu de gauche professionnel.</Text>
          <Text style={styles.paragraph}>Le DG pilote les 7 antennes, les conseillers voient leur portefeuille, l’accueil gère les préinscriptions et le pôle scan traite les pièces recto-verso.</Text>
        </SectionCard>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 18, gap: 18 },
  hero: { borderRadius: 26, padding: 22, gap: 12 },
  kicker: { color: '#DFF2FF', fontWeight: '800', letterSpacing: 1.4 },
  heroTitle: { color: '#fff', fontSize: 28, fontWeight: '900', lineHeight: 34 },
  heroText: { color: '#EAF5FF', fontSize: 15, lineHeight: 22 },
  heroActions: { marginTop: 8, maxWidth: 260 },
  paragraph: { color: colors.text, marginBottom: 10, lineHeight: 21 },
});
