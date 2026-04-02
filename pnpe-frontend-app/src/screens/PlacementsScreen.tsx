import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Ionicons,
  MaterialCommunityIcons,
  Feather,
} from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';

import AppHeader from '@/components/AppHeader';
import FormField from '@/components/FormField';
import ListEmpty from '@/components/ListEmpty';
import PrimaryButton from '@/components/PrimaryButton';
import SectionCard from '@/components/SectionCard';

import {
  createPlacement,
  fetchPlacements,
  getContractTypeMeta,
  getEmploymentStatusMeta,
  sortPlacementsForOperationalView,
} from '@/api/placements';
import { fetchJobSeekers } from '@/api/jobSeekers';
import { fetchCompanies } from '@/api/companies';
import { fetchInterviews } from '@/api/interviews';

import { colors, shadows } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

import {
  CompanyResponse,
  InterviewResponse,
  JobSeekerResponse,
  PlacementResponse,
} from '@/types';

type PlacementForm = {
  jobSeekerId: string;
  companyId: string;
  interviewId: string;
  positionTitle: string;
  customPositionTitle: string;
  startDate: string;
  contractType: string;
  employmentStatus: string;
  notes: string;
};

const EMPLOYMENT_STATUS_OPTIONS = [
  { value: 'DECLARED', label: 'Déclaré' },
  { value: 'CONFIRMED', label: 'Confirmé' },
  { value: 'FAILED', label: 'Échec' },
  { value: 'ENDED', label: 'Terminé' },
];

const CONTRACT_TYPE_OPTIONS = [
  { value: 'CDI', label: 'CDI' },
  { value: 'CDD', label: 'CDD' },
  { value: 'STAGE', label: 'Stage' },
  { value: 'INTERIM', label: 'Intérim' },
  { value: 'FREELANCE', label: 'Freelance' },
  { value: 'AUTRE', label: 'Autre' },
];

const POSITION_OPTIONS = [
  'Assistant administratif',
  'Comptable',
  'Agent commercial',
  'Conseiller clientèle',
  'Caissier',
  'Réceptionniste',
  'Secrétaire',
  'Technicien réseau',
  'Technicien maintenance',
  'Magasinier',
  'Chauffeur',
  'Agent logistique',
  'Superviseur',
  'Agent de sécurité',
  'Community manager',
  'Informaticien',
  'Développeur',
  'Agent RH',
  'Autre',
];

const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const YEAR_OPTIONS = ['2026', '2027', '2028', '2029', '2030'];

function emptyPlacementForm(): PlacementForm {
  return {
    jobSeekerId: '',
    companyId: '',
    interviewId: '',
    positionTitle: 'Assistant administratif',
    customPositionTitle: '',
    startDate: '',
    contractType: 'CDI',
    employmentStatus: 'DECLARED',
    notes: '',
  };
}

function notifySuccess(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

function notifyError(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

function normalizeError(error: any): string {
  console.log('[Placement Screen] normalizeError raw:', error);

  if (!error) return 'Une erreur inconnue est survenue.';
  if (typeof error === 'string') return error;
  if (error?.message) return error.message;
  if (typeof error?.response?.data === 'string') return error.response.data;
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.response?.data?.error) return error.response.data.error;
  return 'Impossible de terminer l’opération.';
}

function SmallSectionTitle({
  icon,
  title,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
}) {
  return (
    <View style={styles.sectionMiniTitleRow}>
      <Ionicons name={icon} size={15} color={colors.royal} />
      <Text style={styles.sectionMiniTitle}>{title}</Text>
    </View>
  );
}

function CompactLabel({
  icon,
  text,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
}) {
  return (
    <View style={styles.inlineLabel}>
      <Ionicons name={icon} size={13} color={colors.royal} />
      <Text style={styles.inlineLabelText}>{text}</Text>
    </View>
  );
}

export default function PlacementsScreen({ navigation }: any) {
  const { session } = useAuth();

  const isAdminView =
    session?.role === 'ROLE_ADMIN_CENTRAL' ||
    session?.role === 'ROLE_SUPER_ADMIN' ||
    session?.role === 'ROLE_DG' ||
    session?.role === 'ROLE_RESPONSABLE_AGENCE';

  const [items, setItems] = useState<PlacementResponse[]>([]);
  const [jobSeekers, setJobSeekers] = useState<JobSeekerResponse[]>([]);
  const [companies, setCompanies] = useState<CompanyResponse[]>([]);
  const [interviews, setInterviews] = useState<InterviewResponse[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);

  const [selected, setSelected] = useState<PlacementResponse | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [contractFilter, setContractFilter] = useState('ALL');

  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [form, setForm] = useState<PlacementForm>(emptyPlacementForm());

  const clearFeedback = () => {
    setSuccessMessage('');
    setErrorMessage('');
  };

  const loadAll = useCallback(async () => {
    clearFeedback();
    setLoading(true);
    console.log('[Placement Screen] loadAll start');

    try {
      const [placementsResult, jobSeekersResult, companiesResult, interviewsResult] =
        await Promise.allSettled([
          fetchPlacements(),
          fetchJobSeekers(),
          fetchCompanies(),
          fetchInterviews(),
        ]);

      console.log('[Placement Screen] placementsResult:', placementsResult);
      console.log('[Placement Screen] jobSeekersResult:', jobSeekersResult);
      console.log('[Placement Screen] companiesResult:', companiesResult);
      console.log('[Placement Screen] interviewsResult:', interviewsResult);

      if (placementsResult.status === 'fulfilled') {
        const normalized = Array.isArray(placementsResult.value)
          ? placementsResult.value
          : Array.isArray((placementsResult.value as any)?.data)
          ? (placementsResult.value as any).data
          : [];
        setItems(normalized);
      } else {
        setItems([]);
      }

      if (jobSeekersResult.status === 'fulfilled') {
        const normalized = Array.isArray(jobSeekersResult.value)
          ? jobSeekersResult.value
          : Array.isArray((jobSeekersResult.value as any)?.data)
          ? (jobSeekersResult.value as any).data
          : [];
        setJobSeekers(normalized);
      } else {
        setJobSeekers([]);
      }

      if (companiesResult.status === 'fulfilled') {
        const normalized = Array.isArray(companiesResult.value)
          ? companiesResult.value
          : Array.isArray((companiesResult.value as any)?.data)
          ? (companiesResult.value as any).data
          : [];
        setCompanies(normalized);
      } else {
        setCompanies([]);
      }

      if (interviewsResult.status === 'fulfilled') {
        const normalized = Array.isArray(interviewsResult.value)
          ? interviewsResult.value
          : Array.isArray((interviewsResult.value as any)?.data)
          ? (interviewsResult.value as any).data
          : [];
        setInterviews(normalized);
      } else {
        setInterviews([]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadAll();
  }, [loadAll]);

  const stats = useMemo(() => {
    const total = items.length;
    const declared = items.filter((item) => (item.employmentStatus || '').toUpperCase() === 'DECLARED').length;
    const confirmed = items.filter((item) => (item.employmentStatus || '').toUpperCase() === 'CONFIRMED').length;
    const failed = items.filter((item) => (item.employmentStatus || '').toUpperCase() === 'FAILED').length;
    const ended = items.filter((item) => (item.employmentStatus || '').toUpperCase() === 'ENDED').length;
    const cdi = items.filter((item) => (item.contractType || '').toUpperCase() === 'CDI').length;
    const cdd = items.filter((item) => (item.contractType || '').toUpperCase() === 'CDD').length;

    return { total, declared, confirmed, failed, ended, cdi, cdd };
  }, [items]);

  const filteredItems = useMemo(() => {
    const normalizedKeyword = keyword.trim().toLowerCase();

    return items.filter((item) => {
      const matchesKeyword =
        !normalizedKeyword ||
        (item.jobSeekerName || '').toLowerCase().includes(normalizedKeyword) ||
        (item.companyName || '').toLowerCase().includes(normalizedKeyword) ||
        (item.counselorName || '').toLowerCase().includes(normalizedKeyword) ||
        (item.positionTitle || '').toLowerCase().includes(normalizedKeyword) ||
        (item.notes || '').toLowerCase().includes(normalizedKeyword);

      const matchesStatus =
        statusFilter === 'ALL' ||
        (item.employmentStatus || '').toUpperCase() === statusFilter;

      const matchesContract =
        contractFilter === 'ALL' ||
        (item.contractType || '').toUpperCase() === contractFilter;

      return matchesKeyword && matchesStatus && matchesContract;
    });
  }, [items, keyword, statusFilter, contractFilter]);

  const orderedItems = useMemo(
    () => sortPlacementsForOperationalView(filteredItems),
    [filteredItems]
  );

  const filteredInterviewsForPlacement = useMemo(() => {
    return interviews.filter((item) => {
      const status = (item.status || '').toUpperCase();
      return status === 'HIRED' || status === 'COMPLETED' || status === 'CONFIRMED';
    });
  }, [interviews]);

  const submitCreate = async () => {
    clearFeedback();
    console.log('[Placement Screen] submitCreate start');
    console.log('[Placement Screen] session:', session);
    console.log('[Placement Screen] form:', form);

    if (!session?.agentProfileId) {
      const message = "Le conseiller connecté n'est pas identifié dans la session.";
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    if (!form.jobSeekerId) {
      const message = 'Le demandeur est obligatoire.';
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    if (!form.companyId) {
      const message = "L’entreprise est obligatoire.";
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    const finalPosition =
      form.positionTitle === 'Autre'
        ? form.customPositionTitle.trim()
        : form.positionTitle.trim();

    if (!finalPosition) {
      const message = 'Le poste est obligatoire.';
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    if (!form.startDate) {
      const message = 'La date de début est obligatoire.';
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    const payload = {
      jobSeekerId: Number(form.jobSeekerId),
      companyId: Number(form.companyId),
      counselorId: Number(session.agentProfileId),
      interviewId: form.interviewId ? Number(form.interviewId) : undefined,
      positionTitle: finalPosition,
      startDate: form.startDate,
      contractType: form.contractType || undefined,
      employmentStatus: form.employmentStatus || undefined,
      notes: form.notes.trim() || undefined,
    };

    console.log('[Placement Screen] create payload:', payload);

    setCreating(true);

    try {
      const created = await createPlacement(payload);
      console.log('[Placement Screen] createPlacement returned:', created);

      setSuccessMessage('Le placement a été créé avec succès.');
      notifySuccess(
        'Placement créé',
        `Le placement de ${created?.jobSeekerName || 'ce demandeur'} a bien été enregistré.`
      );

      await loadAll();

      setShowCreateModal(false);
      setForm(emptyPlacementForm());
    } catch (error: any) {
      console.log('[Placement Screen] submitCreate error:', error);
      const message = normalizeError(error);
      setErrorMessage(message);
      notifyError('Erreur de création', message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Placements"
        subtitle="Pilotage premium des insertions, contrats et confirmations d’emploi."
        rightLabel="Menu"
        onRightPress={() => navigation.openDrawer()}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.royal} />}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <View style={styles.heroHeader}>
            <View style={styles.heroIconBox}>
              <MaterialCommunityIcons name="briefcase-check-outline" size={22} color="#FFFFFF" />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>PNPE • MODULE PLACEMENTS</Text>
              <Text style={styles.heroTitle}>Insertion, contrats et suivi d’emploi</Text>
              <Text style={styles.heroSubtitle}>
                Le module transforme les résultats d’entretien en insertion concrète, suit le type de contrat
                et l’état réel de l’emploi du demandeur.
              </Text>
            </View>
          </View>

          <View style={styles.kpiGrid}>
            <View style={styles.kpiCard}>
              <Ionicons name="briefcase-outline" size={18} color="#FFFFFF" />
              <Text style={styles.kpiValue}>{stats.total}</Text>
              <Text style={styles.kpiLabel}>Placements</Text>
            </View>

            <View style={styles.kpiCard}>
              <Ionicons name="time-outline" size={18} color="#67E8F9" />
              <Text style={[styles.kpiValue, { color: '#67E8F9' }]}>{stats.declared}</Text>
              <Text style={styles.kpiLabel}>Déclarés</Text>
            </View>

            <View style={styles.kpiCard}>
              <Ionicons name="checkmark-circle-outline" size={18} color="#86EFAC" />
              <Text style={[styles.kpiValue, { color: '#86EFAC' }]}>{stats.confirmed}</Text>
              <Text style={styles.kpiLabel}>Confirmés</Text>
            </View>

            <View style={styles.kpiCard}>
              <Ionicons name="close-circle-outline" size={18} color="#FCA5A5" />
              <Text style={[styles.kpiValue, { color: '#FCA5A5' }]}>{stats.failed}</Text>
              <Text style={styles.kpiLabel}>Échecs</Text>
            </View>

            <View style={styles.kpiCard}>
              <Ionicons name="document-text-outline" size={18} color="#C4B5FD" />
              <Text style={[styles.kpiValue, { color: '#C4B5FD' }]}>{stats.cdi}</Text>
              <Text style={styles.kpiLabel}>CDI</Text>
            </View>

            <View style={styles.kpiCard}>
              <Ionicons name="document-outline" size={18} color="#FCD34D" />
              <Text style={[styles.kpiValue, { color: '#FCD34D' }]}>{stats.cdd}</Text>
              <Text style={styles.kpiLabel}>CDD</Text>
            </View>
          </View>
        </View>

        {successMessage ? (
          <View style={styles.feedbackSuccess}>
            <Ionicons name="checkmark-circle" size={18} color="#047857" />
            <Text style={styles.feedbackSuccessText}>{successMessage}</Text>
          </View>
        ) : null}

        {errorMessage ? (
          <View style={styles.feedbackError}>
            <Ionicons name="alert-circle" size={18} color="#B91C1C" />
            <Text style={styles.feedbackErrorText}>{errorMessage}</Text>
          </View>
        ) : null}

        <SectionCard
          title={isAdminView ? 'Pilotage DG / admin des placements' : 'Lecture opérationnelle des placements'}
          subtitle="Vue premium des insertions, filtres compacts et création rapide."
        >
          <View style={styles.filtersGrid}>
            <FormField
              label="Recherche"
              value={keyword}
              onChangeText={setKeyword}
              placeholder="Demandeur, entreprise, poste, conseiller..."
            />

            <View style={styles.filtersCompactRow}>
              <View style={styles.compactFilter}>
                <SmallSectionTitle icon="layers-outline" title="Statut" />
                <View style={styles.pickerShellCompact}>
                  <Picker selectedValue={statusFilter} onValueChange={(value) => setStatusFilter(String(value))}>
                    <Picker.Item label="Tous" value="ALL" />
                    {EMPLOYMENT_STATUS_OPTIONS.map((item) => (
                      <Picker.Item key={item.value} label={item.label} value={item.value} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={styles.compactFilter}>
                <SmallSectionTitle icon="document-attach-outline" title="Contrat" />
                <View style={styles.pickerShellCompact}>
                  <Picker selectedValue={contractFilter} onValueChange={(value) => setContractFilter(String(value))}>
                    <Picker.Item label="Tous" value="ALL" />
                    {CONTRACT_TYPE_OPTIONS.map((item) => (
                      <Picker.Item key={item.value} label={item.label} value={item.value} />
                    ))}
                  </Picker>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.actionRow}>
            <PrimaryButton label="➕ Nouveau placement" onPress={() => setShowCreateModal(true)} />
            <PrimaryButton
              label="⟲ Réinitialiser"
              variant="outline"
              onPress={() => {
                setKeyword('');
                setStatusFilter('ALL');
                setContractFilter('ALL');
              }}
            />
          </View>
        </SectionCard>

        <SectionCard
          title="Portefeuille des placements"
          subtitle="Les insertions les plus structurées et les plus importantes remontent en priorité."
        >
          {loading ? (
            <View style={styles.loaderBox}>
              <ActivityIndicator size="large" color={colors.royal} />
              <Text style={styles.loaderText}>Chargement des placements...</Text>
            </View>
          ) : orderedItems.length === 0 ? (
            <ListEmpty
              title="Aucun placement trouvé"
              subtitle="Aucun placement ne correspond aux filtres ou à la recherche actuelle."
            />
          ) : (
            orderedItems.map((item) => {
              const statusMeta = getEmploymentStatusMeta(item.employmentStatus);

              return (
                <Pressable key={item.id} style={styles.rowCard} onPress={() => setSelected(item)}>
                  <View style={styles.rowGlowTop} />

                  <View style={styles.rowTop}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.titleRow}>
                        <MaterialCommunityIcons name="briefcase-check-outline" size={18} color={colors.royal} />
                        <Text style={styles.name}>{item.jobSeekerName}</Text>
                      </View>

                      <Text style={styles.meta}>
                        {item.companyName} • {item.positionTitle || 'Poste non renseigné'}
                      </Text>
                      <Text style={styles.meta}>
                        Début : {item.startDate || 'Date non renseignée'} • {item.counselorName}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: statusMeta.backgroundColor,
                          borderColor: statusMeta.borderColor,
                        },
                      ]}
                    >
                      <Text style={[styles.statusBadgeText, { color: statusMeta.textColor }]}>
                        {statusMeta.label}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.labelsWrap}>
                    <CompactLabel icon="business-outline" text={item.companyName} />
                    <CompactLabel icon="document-attach-outline" text={getContractTypeMeta(item.contractType)} />
                    <CompactLabel icon="person-outline" text={item.counselorName} />
                  </View>

                  <View style={styles.openBox}>
                    <Feather name="arrow-up-right" size={16} color={colors.royal} />
                    <Text style={styles.openText}>Ouvrir la fiche placement</Text>
                  </View>
                </Pressable>
              );
            })
          )}
        </SectionCard>
      </ScrollView>

      <Modal visible={showCreateModal} animationType="slide" onRequestClose={() => setShowCreateModal(false)}>
        <View style={styles.container}>
          <AppHeader
            title="Créer un placement"
            subtitle="Enregistrement premium d’une insertion alignée au backend."
            rightLabel="Fermer"
            onRightPress={() => setShowCreateModal(false)}
          />

          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <SectionCard
              title="Paramètres du placement"
              subtitle="Le conseiller connecté est automatiquement utilisé dans l’enregistrement."
            >
              <View style={styles.infoBanner}>
                <Ionicons name="person-circle-outline" size={16} color={colors.royal} />
                <Text style={styles.infoBannerText}>
                  Conseiller utilisé : {session?.fullName || 'Utilisateur connecté'}
                </Text>
              </View>

              <View style={styles.filtersGrid}>
                <View style={styles.filterBlock}>
                  <SmallSectionTitle icon="people-outline" title="Demandeur" />
                  <View style={styles.pickerShell}>
                    <Picker
                      selectedValue={form.jobSeekerId}
                      onValueChange={(value) => setForm((prev) => ({ ...prev, jobSeekerId: String(value) }))}
                    >
                      <Picker.Item label="Sélectionner un demandeur" value="" />
                      {jobSeekers.map((item) => (
                        <Picker.Item
                          key={item.id}
                          label={`${item.firstName} ${item.lastName} • ${item.dossierNumber}`}
                          value={String(item.id)}
                        />
                      ))}
                    </Picker>
                  </View>
                </View>

                <View style={styles.filterBlock}>
                  <SmallSectionTitle icon="business-outline" title="Entreprise" />
                  <View style={styles.pickerShell}>
                    <Picker
                      selectedValue={form.companyId}
                      onValueChange={(value) => setForm((prev) => ({ ...prev, companyId: String(value) }))}
                    >
                      <Picker.Item label="Sélectionner une entreprise" value="" />
                      {companies.map((item) => (
                        <Picker.Item
                          key={item.id}
                          label={`${item.name} • ${item.city || 'Ville non renseignée'}`}
                          value={String(item.id)}
                        />
                      ))}
                    </Picker>
                  </View>
                </View>

                <View style={styles.filterBlock}>
                  <SmallSectionTitle icon="calendar-outline" title="Entretien lié (optionnel)" />
                  <View style={styles.pickerShell}>
                    <Picker
                      selectedValue={form.interviewId}
                      onValueChange={(value) => setForm((prev) => ({ ...prev, interviewId: String(value) }))}
                    >
                      <Picker.Item label="Aucun entretien lié" value="" />
                      {filteredInterviewsForPlacement.map((item) => (
                        <Picker.Item
                          key={item.id}
                          label={`${item.jobSeekerName} • ${item.companyName} • ${item.jobTitle}`}
                          value={String(item.id)}
                        />
                      ))}
                    </Picker>
                  </View>
                </View>

                <View style={styles.filterBlock}>
                  <SmallSectionTitle icon="briefcase-outline" title="Poste" />
                  <View style={styles.pickerShell}>
                    <Picker
                      selectedValue={form.positionTitle}
                      onValueChange={(value) => setForm((prev) => ({ ...prev, positionTitle: String(value) }))}
                    >
                      {POSITION_OPTIONS.map((item) => (
                        <Picker.Item key={item} label={item} value={item} />
                      ))}
                    </Picker>
                  </View>
                </View>

                {form.positionTitle === 'Autre' ? (
                  <FormField
                    label="Poste personnalisé"
                    value={form.customPositionTitle}
                    onChangeText={(text) => setForm((prev) => ({ ...prev, customPositionTitle: text }))}
                    placeholder="Ex : Coordinateur terrain"
                  />
                ) : null}

                <View style={styles.filterBlock}>
                  <SmallSectionTitle icon="calendar-clear-outline" title="Date de début" />
                  <View style={styles.pickerShell}>
                    <Picker
                      selectedValue={form.startDate}
                      onValueChange={(value) => setForm((prev) => ({ ...prev, startDate: String(value) }))}
                    >
                      <Picker.Item label="Sélectionner une date" value="" />
                      {YEAR_OPTIONS.flatMap((year) =>
                        MONTH_OPTIONS.flatMap((month) =>
                          DAY_OPTIONS.map((day) => {
                            const value = `${year}-${month}-${day}`;
                            return <Picker.Item key={value} label={value} value={value} />;
                          })
                        )
                      )}
                    </Picker>
                  </View>
                </View>

                <View style={styles.filtersCompactRow}>
                  <View style={styles.compactFilter}>
                    <SmallSectionTitle icon="document-attach-outline" title="Contrat" />
                    <View style={styles.pickerShellCompact}>
                      <Picker
                        selectedValue={form.contractType}
                        onValueChange={(value) => setForm((prev) => ({ ...prev, contractType: String(value) }))}
                      >
                        {CONTRACT_TYPE_OPTIONS.map((item) => (
                          <Picker.Item key={item.value} label={item.label} value={item.value} />
                        ))}
                      </Picker>
                    </View>
                  </View>

                  <View style={styles.compactFilter}>
                    <SmallSectionTitle icon="pulse-outline" title="Statut emploi" />
                    <View style={styles.pickerShellCompact}>
                      <Picker
                        selectedValue={form.employmentStatus}
                        onValueChange={(value) =>
                          setForm((prev) => ({ ...prev, employmentStatus: String(value) }))
                        }
                      >
                        {EMPLOYMENT_STATUS_OPTIONS.map((item) => (
                          <Picker.Item key={item.value} label={item.label} value={item.value} />
                        ))}
                      </Picker>
                    </View>
                  </View>
                </View>

                <FormField
                  label="Notes"
                  value={form.notes}
                  onChangeText={(text) => setForm((prev) => ({ ...prev, notes: text }))}
                  placeholder="Observations liées au placement"
                  multiline
                />
              </View>

              <View style={styles.actionRow}>
                <PrimaryButton label="✅ Créer le placement" onPress={submitCreate} loading={creating} />
                <PrimaryButton
                  label="↺ Réinitialiser"
                  variant="outline"
                  onPress={() => setForm(emptyPlacementForm())}
                />
              </View>
            </SectionCard>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={!!selected} animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={styles.container}>
          <AppHeader
            title={selected?.jobSeekerName || 'Fiche placement'}
            subtitle="Lecture complète et premium de l’insertion."
            rightLabel="Fermer"
            onRightPress={() => setSelected(null)}
          />

          <ScrollView contentContainerStyle={styles.content}>
            {!selected ? (
              <View style={styles.loaderBox}>
                <ActivityIndicator size="large" color={colors.royal} />
                <Text style={styles.loaderText}>Préparation de la fiche placement...</Text>
              </View>
            ) : (
              <>
                <SectionCard
                  title="Synthèse du placement"
                  subtitle="Vue claire de l’entreprise, du poste, du contrat et du statut d’emploi."
                >
                  <View style={styles.overviewGrid}>
                    <View style={styles.overviewCard}>
                      <View style={styles.overviewTitleRow}>
                        <Ionicons name="people-outline" size={15} color={colors.royal} />
                        <Text style={styles.overviewLabel}>Demandeur</Text>
                      </View>
                      <Text style={styles.overviewValue}>{selected.jobSeekerName}</Text>
                    </View>

                    <View style={styles.overviewCard}>
                      <View style={styles.overviewTitleRow}>
                        <Ionicons name="business-outline" size={15} color={colors.royal} />
                        <Text style={styles.overviewLabel}>Entreprise</Text>
                      </View>
                      <Text style={styles.overviewValue}>{selected.companyName}</Text>
                    </View>

                    <View style={styles.overviewCard}>
                      <View style={styles.overviewTitleRow}>
                        <Ionicons name="person-outline" size={15} color={colors.royal} />
                        <Text style={styles.overviewLabel}>Conseiller</Text>
                      </View>
                      <Text style={styles.overviewValue}>{selected.counselorName}</Text>
                    </View>

                    <View style={styles.overviewCard}>
                      <View style={styles.overviewTitleRow}>
                        <Ionicons name="briefcase-outline" size={15} color={colors.royal} />
                        <Text style={styles.overviewLabel}>Poste</Text>
                      </View>
                      <Text style={styles.overviewValue}>{selected.positionTitle || 'Non renseigné'}</Text>
                    </View>

                    <View style={styles.overviewCard}>
                      <View style={styles.overviewTitleRow}>
                        <Ionicons name="calendar-outline" size={15} color={colors.royal} />
                        <Text style={styles.overviewLabel}>Date début</Text>
                      </View>
                      <Text style={styles.overviewValue}>{selected.startDate || 'Non renseignée'}</Text>
                    </View>

                    <View style={styles.overviewCard}>
                      <View style={styles.overviewTitleRow}>
                        <Ionicons name="document-attach-outline" size={15} color={colors.royal} />
                        <Text style={styles.overviewLabel}>Contrat</Text>
                      </View>
                      <Text style={styles.overviewValue}>{getContractTypeMeta(selected.contractType)}</Text>
                    </View>
                  </View>

                  <View style={styles.currentStatusRow}>
                    <View style={styles.statusTitleInline}>
                      <Ionicons name="pulse-outline" size={15} color={colors.royal} />
                      <Text style={styles.currentStatusLabel}>Statut emploi</Text>
                    </View>

                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: getEmploymentStatusMeta(selected.employmentStatus).backgroundColor,
                          borderColor: getEmploymentStatusMeta(selected.employmentStatus).borderColor,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: getEmploymentStatusMeta(selected.employmentStatus).textColor },
                        ]}
                      >
                        {getEmploymentStatusMeta(selected.employmentStatus).label}
                      </Text>
                    </View>
                  </View>
                </SectionCard>

                <SectionCard
                  title="Notes placement"
                  subtitle="Observations et contexte de l’insertion."
                >
                  <View style={styles.notePremiumBox}>
                    <MaterialCommunityIcons name="text-box-outline" size={16} color={colors.royal} />
                    <Text style={styles.notesText}>
                      {selected.notes?.trim() || 'Aucune note enregistrée pour ce placement.'}
                    </Text>
                  </View>
                </SectionCard>
              </>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 16, paddingBottom: 32 },

  hero: {
    borderRadius: 28,
    backgroundColor: '#0F172A',
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
    ...shadows.card,
  },
  heroHeader: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  heroIconBox: {
    width: 50,
    height: 50,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEyebrow: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  heroTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: '900', marginBottom: 8 },
  heroSubtitle: { color: '#CBD5E1', fontSize: 13, lineHeight: 20, fontWeight: '600' },

  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 18 },
  kpiCard: {
    minWidth: '31%',
    flexGrow: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    padding: 14,
    gap: 8,
  },
  kpiValue: { color: '#FFFFFF', fontSize: 24, fontWeight: '900' },
  kpiLabel: { color: '#CBD5E1', fontSize: 12, fontWeight: '700' },

  feedbackSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  feedbackSuccessText: { color: '#065F46', flex: 1, lineHeight: 20, fontWeight: '700' },

  feedbackError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  feedbackErrorText: { color: '#991B1B', flex: 1, lineHeight: 20, fontWeight: '700' },

  filtersGrid: { gap: 12 },
  filtersCompactRow: { flexDirection: 'row', gap: 12 },
  compactFilter: { flex: 1, gap: 8 },
  filterBlock: { gap: 8 },

  pickerShell: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#F8FAFF',
    overflow: 'hidden',
  },
  pickerShellCompact: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#F8FAFF',
    overflow: 'hidden',
    minHeight: 52,
  },

  sectionMiniTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionMiniTitle: {
    color: colors.text,
    fontWeight: '800',
    fontSize: 13,
  },

  actionRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', marginTop: 12 },

  loaderBox: { paddingVertical: 30, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loaderText: { color: colors.muted, fontWeight: '700' },

  rowCard: {
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#DDE7F3',
    backgroundColor: '#FFFFFF',
    marginBottom: 12,
    overflow: 'hidden',
    ...shadows.card,
  },
  rowGlowTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: '#D9B15D',
  },
  rowTop: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: { color: colors.text, fontWeight: '900', fontSize: 16, flexShrink: 1 },
  meta: { color: colors.muted, marginTop: 4, fontWeight: '600' },

  statusBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  statusBadgeText: { fontSize: 12, fontWeight: '900' },

  labelsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  inlineLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F4F8FF',
    borderWidth: 1,
    borderColor: '#DCE8FA',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    maxWidth: '100%',
  },
  inlineLabelText: {
    color: '#25426A',
    fontWeight: '800',
    fontSize: 11,
    flexShrink: 1,
  },

  openBox: { marginTop: 14, flexDirection: 'row', gap: 6, alignItems: 'center' },
  openText: { color: colors.royal, fontWeight: '900' },

  overviewGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  overviewCard: {
    minWidth: '47%',
    flexGrow: 1,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE6F2',
    backgroundColor: '#FFFFFF',
    padding: 14,
    ...shadows.card,
  },
  overviewTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  overviewLabel: { color: colors.muted, fontWeight: '700', fontSize: 12 },
  overviewValue: { color: colors.text, fontWeight: '900', fontSize: 14, lineHeight: 20 },

  currentStatusRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  statusTitleInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  currentStatusLabel: { color: colors.text, fontWeight: '900', fontSize: 14 },

  infoBanner: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  infoBannerText: {
    color: '#1E3A8A',
    flex: 1,
    lineHeight: 19,
    fontWeight: '700',
  },

  notePremiumBox: {
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#DCE8FA',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  notesText: { color: colors.text, lineHeight: 22, fontWeight: '600', flex: 1 },
});