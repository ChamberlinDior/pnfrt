import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ActivityIndicator,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AppHeader from '@/components/AppHeader';
import { RootStackParamList } from '@/navigation/RootNavigator';
import { useAuth } from '@/context/AuthContext';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

type DebugStep = {
  label: string;
  at: string;
};

function nowLabel() {
  const now = new Date();
  return now.toLocaleTimeString();
}

function formatError(error: any) {
  if (!error) return 'Erreur inconnue.';
  if (typeof error === 'string') return error;
  if (error?.message) return error.message;
  if (typeof error?.response?.data === 'string') return error.response.data;
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.response?.data?.error) return error.response.data.error;
  return JSON.stringify(error);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(
        new Error(
          `Le serveur ne répond pas dans le délai attendu (${Math.floor(
            timeoutMs / 1000
          )} secondes). Vérifiez le backend, le réseau, ou l’API de connexion.`
        )
      );
    }, timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timeout);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timeout);
        reject(error);
      });
  });
}

export default function LoginScreen({ navigation }: Props) {
  const { login } = useAuth();

  const [email, setEmail] = useState('dg@pnpe.ga');
  const [password, setPassword] = useState('Admin@12345');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [statusText, setStatusText] = useState('Prêt pour la connexion.');
  const [errorText, setErrorText] = useState('');
  const [successText, setSuccessText] = useState('');
  const [debugSteps, setDebugSteps] = useState<DebugStep[]>([]);

  const isValid = useMemo(() => {
    return email.trim().length > 0 && password.trim().length > 0;
  }, [email, password]);

  const pushStep = (label: string) => {
    setDebugSteps((prev) => [{ label, at: nowLabel() }, ...prev].slice(0, 8));
  };

  const resetMessages = () => {
    setErrorText('');
    setSuccessText('');
    setStatusText('Prêt pour la connexion.');
    setDebugSteps([]);
  };

  const handleLogin = async () => {
    const safeEmail = email.trim().toLowerCase();
    const safePassword = password;

    resetMessages();

    if (!safeEmail || !safePassword.trim()) {
      const message = 'Veuillez renseigner votre email et votre mot de passe.';
      setErrorText(message);
      setStatusText('Validation locale échouée.');
      Alert.alert('Connexion impossible', message);
      return;
    }

    try {
      setLoading(true);

      pushStep('Clic détecté sur le bouton de connexion');
      setStatusText('Préparation de la requête de connexion...');

      pushStep(`Email préparé : ${safeEmail}`);
      setStatusText('Envoi de la demande au backend...');

      const session = await withTimeout(login(safeEmail, safePassword), 15000);

      pushStep('Réponse de connexion reçue du backend');

      if (!session || !(session as any).token) {
        throw new Error("La connexion a répondu, mais aucun token valide n'a été reçu.");
      }

      setStatusText('Connexion validée. Redirection vers le dashboard...');
      setSuccessText(`Connexion réussie pour ${safeEmail}. Redirection en cours...`);
      pushStep('Session valide confirmée, redirection déclenchée');

      navigation.reset({
        index: 0,
        routes: [{ name: 'AppDrawer' }],
      });
    } catch (error: any) {
      const message = formatError(error);

      pushStep(`Erreur capturée : ${message}`);
      setStatusText('Échec de la connexion.');
      setErrorText(message);

      Alert.alert('Connexion impossible', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Connexion interne"
        subtitle="Accès réservé aux agents, conseillers, responsables d’antenne et DG."
        rightLabel="Retour"
        onRightPress={() => navigation.goBack()}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.hero}>
            <View style={styles.heroTopRow}>
              <View style={styles.heroBadge}>
                <MaterialCommunityIcons name="shield-account-outline" size={14} color="#0F172A" />
                <Text style={styles.heroBadgeText}>Espace sécurisé</Text>
              </View>

              <View style={styles.heroPill}>
                <Ionicons name="lock-closed-outline" size={14} color="#0F172A" />
                <Text style={styles.heroPillText}>Authentification PNPE</Text>
              </View>
            </View>

            <Text style={styles.heroTitle}>Accéder à votre espace interne</Text>
            <Text style={styles.heroSubtitle}>
              Connectez-vous avec votre profil interne pour accéder au tableau de bord,
              aux modules métiers et aux vues alignées à votre rôle.
            </Text>
          </View>

          <View style={styles.demoInfoCard}>
            <View style={styles.demoInfoHeader}>
              <Ionicons name="information-circle-outline" size={18} color="#1D4ED8" />
              <Text style={styles.demoInfoTitle}>Compte de démonstration préchargé</Text>
            </View>
            <Text style={styles.demoInfoText}>
              Cette page est préremplie avec le compte DG de démonstration.
            </Text>
            <View style={styles.demoCredentialRow}>
              <Text style={styles.demoCredentialLabel}>Email :</Text>
              <Text style={styles.demoCredentialValue}>dg@pnpe.ga</Text>
            </View>
            <View style={styles.demoCredentialRow}>
              <Text style={styles.demoCredentialLabel}>Mot de passe :</Text>
              <Text style={styles.demoCredentialValue}>Admin@12345</Text>
            </View>
          </View>

          <View style={styles.loginCard}>
            <View style={styles.cardHeader}>
              <View style={styles.cardHeaderIcon}>
                <Ionicons name="person-circle-outline" size={20} color="#1D4ED8" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Authentification</Text>
                <Text style={styles.cardSubtitle}>
                  Cette version affiche précisément à quelle étape la connexion bloque.
                </Text>
              </View>
            </View>

            <View style={styles.form}>
              <View style={styles.fieldBlock}>
                <View style={styles.labelRow}>
                  <Ionicons name="mail-outline" size={14} color="#334155" />
                  <Text style={styles.label}>Email professionnel</Text>
                </View>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="email interne PNPE"
                  placeholderTextColor="#64748B"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                  returnKeyType="next"
                />
              </View>

              <View style={styles.fieldBlock}>
                <View style={styles.labelRow}>
                  <Ionicons name="key-outline" size={14} color="#334155" />
                  <Text style={styles.label}>Mot de passe</Text>
                </View>

                <View style={styles.passwordWrap}>
                  <TextInput
                    style={styles.passwordInput}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="mot de passe"
                    placeholderTextColor="#64748B"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!loading}
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
                  />

                  <Pressable
                    style={styles.eyeButton}
                    onPress={() => setShowPassword((prev) => !prev)}
                    disabled={loading}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color="#334155"
                    />
                  </Pressable>
                </View>
              </View>

              <View style={styles.stateCard}>
                <View style={styles.stateRow}>
                  <Ionicons name="pulse-outline" size={16} color="#1D4ED8" />
                  <Text style={styles.stateTitle}>État actuel</Text>
                </View>
                <Text style={styles.stateText}>{statusText}</Text>
              </View>

              {successText ? (
                <View style={styles.successBox}>
                  <View style={styles.messageHeader}>
                    <Ionicons name="checkmark-circle-outline" size={16} color="#166534" />
                    <Text style={styles.successTitle}>Succès</Text>
                  </View>
                  <Text style={styles.successText}>{successText}</Text>
                </View>
              ) : null}

              {errorText ? (
                <View style={styles.errorBox}>
                  <View style={styles.messageHeader}>
                    <Ionicons name="alert-circle-outline" size={16} color="#991B1B" />
                    <Text style={styles.errorTitle}>Erreur détectée</Text>
                  </View>
                  <Text style={styles.errorText}>{errorText}</Text>
                </View>
              ) : null}

              <View style={styles.traceBox}>
                <View style={styles.messageHeader}>
                  <Ionicons name="list-outline" size={16} color="#334155" />
                  <Text style={styles.traceTitle}>Trace de connexion</Text>
                </View>

                {debugSteps.length === 0 ? (
                  <Text style={styles.traceEmpty}>Aucune étape enregistrée pour le moment.</Text>
                ) : (
                  debugSteps.map((step, index) => (
                    <View key={`${step.at}-${index}`} style={styles.traceItem}>
                      <Text style={styles.traceTime}>{step.at}</Text>
                      <Text style={styles.traceLabel}>{step.label}</Text>
                    </View>
                  ))
                )}
              </View>

              <Pressable
                style={[styles.submitButton, (!isValid || loading) && styles.submitButtonDisabled]}
                onPress={handleLogin}
                disabled={!isValid || loading}
              >
                {loading ? (
                  <View style={styles.submitInline}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.submitText}>Connexion en cours...</Text>
                  </View>
                ) : (
                  <View style={styles.submitInline}>
                    <Ionicons name="log-in-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.submitText}>Se connecter</Text>
                  </View>
                )}
              </Pressable>

              <Pressable style={styles.secondaryButton} onPress={resetMessages} disabled={loading}>
                <Ionicons name="refresh-outline" size={16} color="#0F172A" />
                <Text style={styles.secondaryButtonText}>Réinitialiser les messages</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.helpCard}>
            <Ionicons name="information-circle-outline" size={18} color="#1D4ED8" />
            <Text style={styles.helper}>
              Cette page affiche maintenant le statut, les erreurs et les étapes de traitement
              pour identifier clairement où la connexion se bloque.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F3F6FA',
  },

  content: {
    padding: 18,
    gap: 18,
  },

  hero: {
    backgroundColor: '#0F172A',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
  },

  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },

  heroBadge: {
    backgroundColor: '#FDE68A',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  heroBadgeText: {
    color: '#0F172A',
    fontSize: 11,
    fontWeight: '900',
  },

  heroPill: {
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  heroPillText: {
    color: '#0F172A',
    fontSize: 11,
    fontWeight: '800',
  },

  heroTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 6,
  },

  heroSubtitle: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '600',
  },

  demoInfoCard: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 18,
    padding: 14,
    gap: 6,
  },

  demoInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },

  demoInfoTitle: {
    color: '#1E3A8A',
    fontSize: 13,
    fontWeight: '900',
  },

  demoInfoText: {
    color: '#1E3A8A',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },

  demoCredentialRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },

  demoCredentialLabel: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '900',
  },

  demoCredentialValue: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '700',
  },

  loginCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D9E2EC',
    overflow: 'hidden',
  },

  cardHeader: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },

  cardHeaderIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  cardTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },

  cardSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '600',
  },

  form: {
    padding: 16,
    gap: 14,
  },

  fieldBlock: {
    gap: 8,
  },

  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  label: {
    fontSize: 12,
    fontWeight: '900',
    color: '#334155',
  },

  input: {
    minHeight: 48,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    color: '#0F172A',
    fontSize: 14,
  },

  passwordWrap: {
    minHeight: 48,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },

  passwordInput: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 14,
    color: '#0F172A',
    fontSize: 14,
  },

  eyeButton: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },

  stateCard: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 14,
    padding: 12,
  },

  stateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },

  stateTitle: {
    color: '#1E3A8A',
    fontSize: 12,
    fontWeight: '900',
  },

  stateText: {
    color: '#1E3A8A',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '700',
  },

  successBox: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 14,
    padding: 12,
  },

  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    padding: 12,
  },

  messageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },

  successTitle: {
    color: '#166534',
    fontSize: 12,
    fontWeight: '900',
  },

  successText: {
    color: '#166534',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '700',
  },

  errorTitle: {
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '900',
  },

  errorText: {
    color: '#991B1B',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '700',
  },

  traceBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },

  traceTitle: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '900',
  },

  traceEmpty: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },

  traceItem: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 8,
    gap: 2,
  },

  traceTime: {
    color: '#1D4ED8',
    fontSize: 11,
    fontWeight: '900',
  },

  traceLabel: {
    color: '#334155',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },

  submitButton: {
    minHeight: 50,
    borderRadius: 16,
    backgroundColor: '#1D4ED8',
    alignItems: 'center',
    justifyContent: 'center',
  },

  submitButtonDisabled: {
    opacity: 0.55,
  },

  submitInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  submitText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },

  secondaryButton: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },

  secondaryButtonText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '900',
  },

  helpCard: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },

  helper: {
    flex: 1,
    color: '#1E3A8A',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '700',
  },
});