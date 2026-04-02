import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons, MaterialCommunityIcons, Feather, AntDesign } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';

import AppHeader from '@/components/AppHeader';
import FormField from '@/components/FormField';
import ListEmpty from '@/components/ListEmpty';
import PrimaryButton from '@/components/PrimaryButton';
import SectionCard from '@/components/SectionCard';

import {
  createCompany,
  fetchCompanies,
  fetchCompanyById,
  getCompanyStatusMeta,
  sortCompaniesForOperationalView,
} from '@/api/companies';
import { fetchInterviews, getInterviewStatusMeta } from '@/api/interviews';

import { colors, shadows } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { CompanyResponse, InterviewResponse } from '@/types';

type CompanyFormState = {
  presetKey: string;
  name: string;
  sector: string;
  city: string;
  address: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  partnershipNotes: string;
  status: string;
};

type CompanyPreset = {
  key: string;
  name: string;
  sector: string;
  city: string;
  address: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  partnershipNotes: string;
  status: string;
};

type CompanyOperationalMetrics = {
  interviewsCount: number;
  hiresCount: number;
  performancePercent: number;
};

const COMPANY_STATUS_OPTIONS = [
  { value: 'PROSPECT', label: 'Prospect' },
  { value: 'ACTIVE_PARTNER', label: 'Actif' },
  { value: 'LOW_COOPERATION', label: 'Faible coopération' },
  { value: 'SUSPENDED', label: 'Suspendu' },
  { value: 'STRATEGIC_PARTNER', label: 'Stratégique' },
];

const CITY_OPTIONS = [
  'Libreville',
  'Port-Gentil',
  'Franceville',
  'Oyem',
  'Moanda',
  'Lambaréné',
  'Mouila',
  'Koulamoutou',
  'Tchibanga',
  'Makokou',
  'Ntoum',
  'Akanda',
  'Owendo',
  'Bitam',
  'Gamba',
  'Mayumba',
  'Lastoursville',
  'Autre',
];

const SECTOR_OPTIONS = [
  'Pétrole et gaz',
  'Banque et finance',
  'Télécommunications',
  'Transport et logistique',
  'Grande distribution',
  'Commerce',
  'BTP et immobilier',
  'Industrie',
  'Mines',
  'Bois et exploitation forestière',
  'Énergie',
  'Services',
  'Informatique et numérique',
  'Hôtellerie et restauration',
  'Santé',
  'Éducation et formation',
  'Administration et parapublic',
  'Assurance',
  'Agriculture',
  'Pêche',
  'Autre',
];

const COMPANY_PRESETS: CompanyPreset[] = [
  {
    key: 'TOTAL_GABON',
    name: 'TotalEnergies EP Gabon',
    sector: 'Pétrole et gaz',
    city: 'Port-Gentil',
    address: 'Port-Gentil, Ogooué-Maritime, Gabon',
    contactName: 'Direction Ressources Humaines',
    contactEmail: 'partenariats.rh@total-gabon.demo',
    contactPhone: '+241 01 00 00 01',
    partnershipNotes:
      "Partenaire stratégique potentiel pour métiers techniques, sécurité, maintenance, support administratif, logistique et opérations terrain.",
    status: 'STRATEGIC_PARTNER',
  },
  {
    key: 'BGFI',
    name: 'BGFI Bank Gabon',
    sector: 'Banque et finance',
    city: 'Libreville',
    address: 'Libreville, Estuaire, Gabon',
    contactName: 'Pôle Talents et Recrutement',
    contactEmail: 'recrutement@bgfi-demo.ga',
    contactPhone: '+241 01 10 10 01',
    partnershipNotes:
      'Très bonne cible pour profils banque, accueil, caisse, back-office, conformité, commercial et support siège.',
    status: 'ACTIVE_PARTNER',
  },
  {
    key: 'AIRTEL',
    name: 'Airtel Gabon',
    sector: 'Télécommunications',
    city: 'Libreville',
    address: 'Libreville, Estuaire, Gabon',
    contactName: 'Service Partenariats Emploi',
    contactEmail: 'partenariats@airtel-gabon.demo',
    contactPhone: '+241 01 20 20 01',
    partnershipNotes:
      'Entreprise intéressante pour profils commerciaux, service client, réseau, support technique, marketing et administratif.',
    status: 'ACTIVE_PARTNER',
  },
  {
    key: 'COMILOG',
    name: 'Comilog',
    sector: 'Mines',
    city: 'Moanda',
    address: 'Moanda, Haut-Ogooué, Gabon',
    contactName: 'Coordination RH et Insertion',
    contactEmail: 'insertion@comilog-demo.ga',
    contactPhone: '+241 01 40 40 01',
    partnershipNotes:
      'Entreprise stratégique pour métiers miniers, maintenance, logistique, sécurité, administration et fonctions support.',
    status: 'STRATEGIC_PARTNER',
  },
  {
    key: 'SETRAG',
    name: 'SETRAG',
    sector: 'Transport et logistique',
    city: 'Libreville',
    address: 'Libreville, Estuaire, Gabon',
    contactName: 'Cellule Recrutement Opérationnel',
    contactEmail: 'recrutement@setrag-demo.ga',
    contactPhone: '+241 01 50 50 01',
    partnershipNotes:
      'Entreprise très pertinente pour logistique, transport, maintenance, supervision, sécurité et fonctions administratives.',
    status: 'ACTIVE_PARTNER',
  },
];

function normalizeError(error: any): string {
  if (!error) return 'Une erreur inconnue est survenue.';
  if (typeof error === 'string') return error;
  if (error?.message) return error.message;
  if (typeof error?.response?.data === 'string') return error.response.data;
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.response?.data?.error) return error.response.data.error;
  return 'Impossible de terminer l’opération.';
}

function emptyForm(): CompanyFormState {
  return {
    presetKey: '',
    name: '',
    sector: '',
    city: '',
    address: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '+241 ',
    partnershipNotes: '',
    status: 'PROSPECT',
  };
}

function applyPresetToForm(preset: CompanyPreset): CompanyFormState {
  return {
    presetKey: preset.key,
    name: preset.name,
    sector: preset.sector,
    city: preset.city,
    address: preset.address,
    contactName: preset.contactName,
    contactEmail: preset.contactEmail,
    contactPhone: preset.contactPhone,
    partnershipNotes: preset.partnershipNotes,
    status: preset.status,
  };
}

function fmtDateTime(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return isNaN(date.getTime()) ? value : date.toLocaleString('fr-FR');
}

function normalizeText(value?: string | null) {
  return (value || '').trim().toLowerCase();
}

function safeNumber(value: any) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function isInterviewHired(interview: InterviewResponse) {
  const status = normalizeText((interview as any)?.status);
  const followUpDecision = normalizeText((interview as any)?.followUpDecision);
  const applicantFeedback = normalizeText((interview as any)?.applicantFeedback);
  const companyFeedback = normalizeText((interview as any)?.companyFeedback);
  const proposedContractType = normalizeText((interview as any)?.proposedContractType);
  const hiredAt = (interview as any)?.hiredAt;

  return (
    status === 'hired' ||
    status === 'recruted' ||
    status === 'recruited' ||
    status === 'embauche' ||
    status === 'embauché' ||
    followUpDecision.includes('hired') ||
    followUpDecision.includes('embauche') ||
    followUpDecision.includes('embauché') ||
    applicantFeedback.includes('hired') ||
    applicantFeedback.includes('embauche') ||
    companyFeedback.includes('hired') ||
    companyFeedback.includes('embauche') ||
    !!proposedContractType ||
    !!hiredAt
  );
}

function getCompanyOperationalMetrics(
  company: CompanyResponse,
  interviews: InterviewResponse[]
): CompanyOperationalMetrics {
  const companyName = normalizeText(company.name);

  const relatedInterviews = interviews.filter((interview) => {
    const interviewCompanyName = normalizeText((interview as any)?.companyName);
    return companyName && interviewCompanyName === companyName;
  });

  const backendInterviewsCount = safeNumber((company as any)?.totalInterviews);
  const backendHiresCount = safeNumber((company as any)?.totalHires);

  const derivedInterviewsCount = relatedInterviews.length;
  const derivedHiresCount = relatedInterviews.filter(isInterviewHired).length;

  const interviewsCount = Math.max(backendInterviewsCount, derivedInterviewsCount);
  const hiresCount = Math.max(backendHiresCount, derivedHiresCount);

  let performancePercent = 0;

  if (interviewsCount > 0) {
    performancePercent = Math.round((hiresCount / interviewsCount) * 100);
  } else if (hiresCount > 0) {
    performancePercent = 100;
  }

  if (performancePercent < 0) performancePercent = 0;
  if (performancePercent > 100) performancePercent = 100;

  return {
    interviewsCount,
    hiresCount,
    performancePercent,
  };
}

export default function CompaniesScreen({ navigation }: any) {
  const { session } = useAuth();

  const isAdminView =
    session?.role === 'ROLE_ADMIN_CENTRAL' ||
    session?.role === 'ROLE_SUPER_ADMIN' ||
    session?.role === 'ROLE_DG' ||
    session?.role === 'ROLE_RESPONSABLE_AGENCE';

  const [items, setItems] = useState<CompanyResponse[]>([]);
  const [interviews, setInterviews] = useState<InterviewResponse[]>([]);
  const [selected, setSelected] = useState<CompanyResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [sectorFilter, setSectorFilter] = useState('ALL');

  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [form, setForm] = useState<CompanyFormState>(emptyForm());

  const clearFeedback = () => {
    setSuccessMessage('');
    setErrorMessage('');
  };

  const loadAll = useCallback(async () => {
    clearFeedback();
    setLoading(true);

    try {
      const [companiesResult, interviewsResult] = await Promise.allSettled([
        fetchCompanies(),
        fetchInterviews(),
      ]);

      if (companiesResult.status === 'fulfilled') {
        const normalized = Array.isArray(companiesResult.value)
          ? companiesResult.value
          : Array.isArray((companiesResult.value as any)?.data)
          ? (companiesResult.value as any).data
          : [];
        setItems(normalized);
      } else {
        setItems([]);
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

  const existingCompanyNames = useMemo(() => {
    return new Set(items.map((item) => (item.name || '').trim().toLowerCase()).filter(Boolean));
  }, [items]);

  const cityOptionsComputed = useMemo(() => {
    const dynamicCities = items.map((item) => item.city?.trim()).filter(Boolean) as string[];
    return Array.from(new Set([...CITY_OPTIONS, ...dynamicCities]));
  }, [items]);

  const sectorOptionsComputed = useMemo(() => {
    const dynamicSectors = items.map((item) => item.sector?.trim()).filter(Boolean) as string[];
    return Array.from(new Set([...SECTOR_OPTIONS, ...dynamicSectors]));
  }, [items]);

  const filteredItems = useMemo(() => {
    const normalizedKeyword = keyword.trim().toLowerCase();

    return items.filter((item) => {
      const matchesKeyword =
        !normalizedKeyword ||
        (item.name || '').toLowerCase().includes(normalizedKeyword) ||
        (item.sector || '').toLowerCase().includes(normalizedKeyword) ||
        (item.city || '').toLowerCase().includes(normalizedKeyword) ||
        (item.contactName || '').toLowerCase().includes(normalizedKeyword) ||
        (item.contactEmail || '').toLowerCase().includes(normalizedKeyword) ||
        (item.contactPhone || '').toLowerCase().includes(normalizedKeyword);

      const matchesStatus =
        statusFilter === 'ALL' || (item.status || '').toUpperCase() === statusFilter;

      const matchesCity =
        cityFilter === 'ALL' ||
        (item.city || '').trim().toLowerCase() === cityFilter.trim().toLowerCase();

      const matchesSector =
        sectorFilter === 'ALL' ||
        (item.sector || '').trim().toLowerCase() === sectorFilter.trim().toLowerCase();

      return matchesKeyword && matchesStatus && matchesCity && matchesSector;
    });
  }, [items, keyword, statusFilter, cityFilter, sectorFilter]);

  const orderedItems = useMemo(() => sortCompaniesForOperationalView(filteredItems), [filteredItems]);

  const stats = useMemo(() => {
    const total = items.length;
    const activePartners = items.filter((item) => (item.status || '').toUpperCase() === 'ACTIVE_PARTNER').length;
    const strategicPartners = items.filter((item) => (item.status || '').toUpperCase() === 'STRATEGIC_PARTNER').length;
    const prospects = items.filter((item) => (item.status || '').toUpperCase() === 'PROSPECT').length;
    const suspended = items.filter((item) => (item.status || '').toUpperCase() === 'SUSPENDED').length;

    const totals = items.reduce(
      (acc, company) => {
        const metrics = getCompanyOperationalMetrics(company, interviews);
        acc.totalInterviews += metrics.interviewsCount;
        acc.totalHires += metrics.hiresCount;
        return acc;
      },
      { totalInterviews: 0, totalHires: 0 }
    );

    return {
      total,
      activePartners,
      strategicPartners,
      prospects,
      suspended,
      totalInterviews: totals.totalInterviews,
      totalHires: totals.totalHires,
    };
  }, [items, interviews]);

  const openDetails = async (id: number) => {
    clearFeedback();
    setDetailLoading(true);

    try {
      const detail = await fetchCompanyById(id);
      setSelected(detail);
    } catch (error: any) {
      setErrorMessage(normalizeError(error));
    } finally {
      setDetailLoading(false);
    }
  };

  const selectedCompanyInterviews = useMemo(() => {
    if (!selected) return [];
    return interviews
      .filter(
        (item) =>
          normalizeText((item as any).companyName) === normalizeText(selected.name)
      )
      .sort(
        (a, b) =>
          new Date((b as any).interviewDate).getTime() - new Date((a as any).interviewDate).getTime()
      );
  }, [interviews, selected]);

  const selectedCompanyMetrics = useMemo(() => {
    if (!selected) {
      return { interviewsCount: 0, hiresCount: 0, performancePercent: 0 };
    }
    return getCompanyOperationalMetrics(selected, interviews);
  }, [selected, interviews]);

  const submitCreate = async () => {
    clearFeedback();

    if (!form.name.trim()) {
      setErrorMessage("Le nom de l’entreprise est obligatoire.");
      return;
    }

    if (existingCompanyNames.has(form.name.trim().toLowerCase())) {
      setErrorMessage('Cette entreprise existe déjà dans le système.');
      return;
    }

    setCreating(true);

    try {
      await createCompany({
        name: form.name.trim(),
        sector: form.sector.trim() || undefined,
        city: form.city.trim() || undefined,
        address: form.address.trim() || undefined,
        contactName: form.contactName.trim() || undefined,
        contactEmail: form.contactEmail.trim() || undefined,
        contactPhone: form.contactPhone.trim() || undefined,
        partnershipNotes: form.partnershipNotes.trim() || undefined,
        status: form.status,
      });

      setSuccessMessage("L’entreprise a été enregistrée avec succès.");
      setShowCreateModal(false);
      setForm(emptyForm());
      await loadAll();
    } catch (error: any) {
      setErrorMessage(normalizeError(error));
    } finally {
      setCreating(false);
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Entreprises partenaires"
        subtitle="Tableau premium des partenaires, entretiens et recrutements"
        rightLabel="Menu"
        onRightPress={() => navigation.openDrawer()}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.royal} />
        }
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <View style={styles.heroGlowOne} />
          <View style={styles.heroGlowTwo} />

          <View style={styles.heroHeader}>
            <View style={styles.heroIconBox}>
              <MaterialCommunityIcons name="domain" size={24} color="#FFFFFF" />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>PNPE • TABLEAU ENTREPRISES</Text>
              <Text style={styles.heroTitle}>Portefeuille national entreprises</Text>
              <Text style={styles.heroSubtitle}>
                Lecture futuriste du réseau entreprises, niveau de coopération, activité d’entretien
                et capacité de recrutement.
              </Text>
            </View>
          </View>

          <View style={styles.kpiGrid}>
            {[
              { label: 'Entreprises', value: stats.total, icon: 'business-outline', color: '#FFFFFF' },
              { label: 'Actives', value: stats.activePartners, icon: 'checkmark-done-circle-outline', color: '#86EFAC' },
              { label: 'Stratégiques', value: stats.strategicPartners, icon: 'diamond-outline', color: '#C4B5FD' },
              { label: 'Prospects', value: stats.prospects, icon: 'sparkles-outline', color: '#FCD34D' },
              { label: 'Entretiens', value: stats.totalInterviews, icon: 'calendar-outline', color: '#67E8F9' },
              { label: 'Recrutements', value: stats.totalHires, icon: 'briefcase-outline', color: '#BBF7D0' },
            ].map((item) => (
              <View key={item.label} style={styles.kpiCard}>
                <Ionicons name={item.icon as any} size={18} color={item.color} />
                <Text style={[styles.kpiValue, { color: item.color }]}>{item.value}</Text>
                <Text style={styles.kpiLabel}>{item.label}</Text>
              </View>
            ))}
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
          title={isAdminView ? 'Pilotage stratégique des entreprises' : 'Lecture opérationnelle des entreprises'}
          subtitle="Recherche rapide, filtres métier et création assistée."
        >
          <View style={styles.filtersGrid}>
            <FormField
              label="Recherche"
              value={keyword}
              onChangeText={setKeyword}
              placeholder="Nom, secteur, ville, contact, email, téléphone"
            />

            <View style={styles.filtersCompactRow}>
              <View style={styles.compactFilter}>
                <Text style={styles.filterLabel}>Statut</Text>
                <View style={styles.pickerShellCompact}>
                  <Picker selectedValue={statusFilter} onValueChange={(value) => setStatusFilter(String(value))}>
                    <Picker.Item label="Tous" value="ALL" />
                    {COMPANY_STATUS_OPTIONS.map((item) => (
                      <Picker.Item key={item.value} label={item.label} value={item.value} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={styles.compactFilter}>
                <Text style={styles.filterLabel}>Ville</Text>
                <View style={styles.pickerShellCompact}>
                  <Picker selectedValue={cityFilter} onValueChange={(value) => setCityFilter(String(value))}>
                    <Picker.Item label="Toutes" value="ALL" />
                    {cityOptionsComputed.map((item) => (
                      <Picker.Item key={item} label={item} value={item} />
                    ))}
                  </Picker>
                </View>
              </View>
            </View>

            <View style={styles.filterBlock}>
              <Text style={styles.filterLabel}>Secteur</Text>
              <View style={styles.pickerShell}>
                <Picker selectedValue={sectorFilter} onValueChange={(value) => setSectorFilter(String(value))}>
                  <Picker.Item label="Tous les secteurs" value="ALL" />
                  {sectorOptionsComputed.map((item) => (
                    <Picker.Item key={item} label={item} value={item} />
                  ))}
                </Picker>
              </View>
            </View>
          </View>

          <View style={styles.actionRow}>
            <PrimaryButton label="Nouvelle entreprise" onPress={() => setShowCreateModal(true)} />
            <PrimaryButton
              label="Réinitialiser"
              variant="outline"
              onPress={() => {
                setKeyword('');
                setStatusFilter('ALL');
                setCityFilter('ALL');
                setSectorFilter('ALL');
              }}
            />
          </View>
        </SectionCard>

        <SectionCard
          title="Tableau des entreprises"
          subtitle={`${orderedItems.length} entreprise(s) affichée(s) • Lecture type dashboard premium`}
        >
          {loading ? (
            <View style={styles.loaderBox}>
              <ActivityIndicator size="large" color={colors.royal} />
              <Text style={styles.loaderText}>Chargement des entreprises...</Text>
            </View>
          ) : orderedItems.length === 0 ? (
            <ListEmpty
              title="Aucune entreprise trouvée"
              subtitle="Aucune entreprise ne correspond à la recherche ou aux filtres."
            />
          ) : (
            <View style={styles.tableShell}>
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View style={{ minWidth: 1680 }}>
                  <View style={styles.tHead}>
                    {[
                      '#',
                      'Entreprise',
                      'Secteur',
                      'Ville',
                      'Contact',
                      'Email',
                      'Téléphone',
                      'Statut',
                      'Entretiens',
                      'Recrutements',
                      'Performance',
                      'Actions',
                    ].map((header, index) => (
                      <Text
                        key={header}
                        style={[
                          styles.th,
                          [
                            styles.cIndex,
                            styles.cCompany,
                            styles.cSector,
                            styles.cCity,
                            styles.cContact,
                            styles.cEmail,
                            styles.cPhone,
                            styles.cStatus,
                            styles.cInterviews,
                            styles.cHires,
                            styles.cPerf,
                            styles.cActions,
                          ][index],
                        ]}
                      >
                        {header}
                      </Text>
                    ))}
                  </View>

                  {orderedItems.map((item, index) => {
                    const statusMeta = getCompanyStatusMeta(item.status);
                    const metrics = getCompanyOperationalMetrics(item, interviews);

                    return (
                      <Pressable
                        key={item.id}
                        style={[styles.tRow, index % 2 === 1 && styles.tRowAlt]}
                        onPress={() => openDetails(item.id)}
                      >
                        <Text style={[styles.td, styles.cIndex, styles.mutedCell]}>{index + 1}</Text>

                        <View style={[styles.tdBox, styles.cCompany]}>
                          <View style={styles.companyIdentity}>
                            <View style={styles.companyAvatar}>
                              <Text style={styles.companyAvatarText}>
                                {(item.name || 'E').slice(0, 2).toUpperCase()}
                              </Text>
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.companyName}>{item.name}</Text>
                              <Text style={styles.companySub}>
                                {item.address || 'Adresse non renseignée'}
                              </Text>
                            </View>
                          </View>
                        </View>

                        <Text style={[styles.td, styles.cSector]}>
                          {item.sector || '—'}
                        </Text>

                        <Text style={[styles.td, styles.cCity]}>
                          {item.city || '—'}
                        </Text>

                        <Text style={[styles.td, styles.cContact]}>
                          {item.contactName || '—'}
                        </Text>

                        <Text style={[styles.td, styles.cEmail]}>
                          {item.contactEmail || '—'}
                        </Text>

                        <Text style={[styles.td, styles.cPhone]}>
                          {(item.contactPhone || '+241').split('\n')[0]}
                        </Text>

                        <View style={[styles.tdBox, styles.cStatus]}>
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

                        <View style={[styles.tdBoxCenter, styles.cInterviews]}>
                          <Ionicons name="calendar-outline" size={15} color={colors.royal} />
                          <Text style={styles.metricCellValue}>{metrics.interviewsCount}</Text>
                        </View>

                        <View style={[styles.tdBoxCenter, styles.cHires]}>
                          <Ionicons name="briefcase-outline" size={15} color={colors.success} />
                          <Text style={styles.metricCellValue}>{metrics.hiresCount}</Text>
                        </View>

                        <View style={[styles.tdBox, styles.cPerf]}>
                          <View style={styles.perfPill}>
                            <AntDesign name="linechart" size={13} color="#7C3AED" />
                            <Text style={styles.perfText}>{metrics.performancePercent}%</Text>
                          </View>
                        </View>

                        <View style={[styles.tdBox, styles.cActions]}>
                          <Pressable style={styles.rowActionBtn} onPress={() => openDetails(item.id)}>
                            <Feather name="eye" size={15} color={colors.royal} />
                            <Text style={styles.rowActionBtnText}>Ouvrir</Text>
                          </Pressable>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          )}
        </SectionCard>
      </ScrollView>

      <Modal visible={showCreateModal} animationType="slide" onRequestClose={() => setShowCreateModal(false)}>
        <View style={styles.container}>
          <AppHeader
            title="Nouvelle entreprise"
            subtitle="Création premium assistée et structurée"
            rightLabel="Fermer"
            onRightPress={() => setShowCreateModal(false)}
          />

          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <SectionCard
              title="Bibliothèque d’entreprises"
              subtitle="Pré-remplissage intelligent pour la démonstration et la saisie rapide"
            >
              <View style={styles.filterBlock}>
                <Text style={styles.filterLabel}>Entreprise suggérée</Text>
                <View style={styles.pickerShell}>
                  <Picker
                    selectedValue={form.presetKey}
                    onValueChange={(value) => {
                      const nextValue = String(value);

                      if (!nextValue) {
                        setForm((prev) => ({ ...prev, presetKey: '' }));
                        return;
                      }

                      const preset = COMPANY_PRESETS.find((item) => item.key === nextValue);
                      if (preset) {
                        setForm(applyPresetToForm(preset));
                      }
                    }}
                  >
                    <Picker.Item label="Sélectionner une entreprise type" value="" />
                    {COMPANY_PRESETS.map((item) => (
                      <Picker.Item key={item.key} label={item.name} value={item.key} />
                    ))}
                  </Picker>
                </View>
              </View>
            </SectionCard>

            <SectionCard
              title="Informations de l’entreprise"
              subtitle="Toutes les données enregistrées serviront au suivi des entretiens et recrutements"
            >
              <View style={styles.filtersGrid}>
                <FormField
                  label="Nom *"
                  value={form.name}
                  onChangeText={(text) =>
                    setForm((prev) => ({
                      ...prev,
                      name: text,
                      presetKey: prev.presetKey || 'MANUAL',
                    }))
                  }
                />

                <View style={styles.filtersCompactRow}>
                  <View style={styles.compactFilter}>
                    <Text style={styles.filterLabel}>Secteur</Text>
                    <View style={styles.pickerShellCompact}>
                      <Picker
                        selectedValue={form.sector}
                        onValueChange={(value) => setForm((prev) => ({ ...prev, sector: String(value) }))}
                      >
                        <Picker.Item label="Choisir" value="" />
                        {sectorOptionsComputed.map((item) => (
                          <Picker.Item key={item} label={item} value={item} />
                        ))}
                      </Picker>
                    </View>
                  </View>

                  <View style={styles.compactFilter}>
                    <Text style={styles.filterLabel}>Ville</Text>
                    <View style={styles.pickerShellCompact}>
                      <Picker
                        selectedValue={form.city}
                        onValueChange={(value) => setForm((prev) => ({ ...prev, city: String(value) }))}
                      >
                        <Picker.Item label="Choisir" value="" />
                        {cityOptionsComputed.map((item) => (
                          <Picker.Item key={item} label={item} value={item} />
                        ))}
                      </Picker>
                    </View>
                  </View>
                </View>

                <FormField
                  label="Adresse"
                  value={form.address}
                  onChangeText={(text) => setForm((prev) => ({ ...prev, address: text }))}
                />

                <FormField
                  label="Contact principal"
                  value={form.contactName}
                  onChangeText={(text) => setForm((prev) => ({ ...prev, contactName: text }))}
                />

                <FormField
                  label="Email"
                  value={form.contactEmail}
                  onChangeText={(text) => setForm((prev) => ({ ...prev, contactEmail: text }))}
                />

                <FormField
                  label="Téléphone"
                  value={form.contactPhone}
                  onChangeText={(text) => setForm((prev) => ({ ...prev, contactPhone: text }))}
                  multiline
                />

                <View style={styles.filterBlock}>
                  <Text style={styles.filterLabel}>Statut</Text>
                  <View style={styles.pickerShell}>
                    <Picker
                      selectedValue={form.status}
                      onValueChange={(value) => setForm((prev) => ({ ...prev, status: String(value) }))}
                    >
                      {COMPANY_STATUS_OPTIONS.map((item) => (
                        <Picker.Item key={item.value} label={item.label} value={item.value} />
                      ))}
                    </Picker>
                  </View>
                </View>

                <FormField
                  label="Note partenariat"
                  value={form.partnershipNotes}
                  onChangeText={(text) => setForm((prev) => ({ ...prev, partnershipNotes: text }))}
                  multiline
                />
              </View>

              <View style={styles.actionRow}>
                <PrimaryButton label="Enregistrer l’entreprise" onPress={submitCreate} loading={creating} />
                <PrimaryButton label="Réinitialiser" variant="outline" onPress={() => setForm(emptyForm())} />
              </View>
            </SectionCard>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={!!selected} animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={styles.container}>
          <AppHeader
            title={selected?.name || 'Fiche entreprise'}
            subtitle="Lecture complète de l’entreprise et de ses entretiens"
            rightLabel="Fermer"
            onRightPress={() => setSelected(null)}
          />

          <ScrollView contentContainerStyle={styles.content}>
            {detailLoading || !selected ? (
              <View style={styles.loaderBox}>
                <ActivityIndicator size="large" color={colors.royal} />
                <Text style={styles.loaderText}>Préparation de la fiche entreprise...</Text>
              </View>
            ) : (
              <>
                <SectionCard
                  title="Vue générale entreprise"
                  subtitle="Lecture exécutive et opérationnelle"
                >
                  <View style={styles.detailHero}>
                    <View style={styles.detailLeft}>
                      <View style={styles.detailBadgeIcon}>
                        <MaterialCommunityIcons name="office-building-outline" size={22} color="#FFFFFF" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.detailName}>{selected.name}</Text>
                        <Text style={styles.detailSub}>
                          {selected.sector || 'Secteur non renseigné'} • {selected.city || 'Ville non renseignée'}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: getCompanyStatusMeta(selected.status).backgroundColor,
                          borderColor: getCompanyStatusMeta(selected.status).borderColor,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: getCompanyStatusMeta(selected.status).textColor },
                        ]}
                      >
                        {getCompanyStatusMeta(selected.status).label}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.overviewGrid}>
                    {[
                      { icon: 'location-outline', label: 'Adresse', value: selected.address || 'Non renseignée' },
                      { icon: 'person-outline', label: 'Contact', value: selected.contactName || 'Non renseigné' },
                      { icon: 'mail-outline', label: 'Email', value: selected.contactEmail || 'Non renseigné' },
                      { icon: 'call-outline', label: 'Téléphone', value: selected.contactPhone || '+241' },
                      { icon: 'calendar-outline', label: 'Entretiens', value: String(selectedCompanyMetrics.interviewsCount) },
                      { icon: 'briefcase-outline', label: 'Recrutements', value: String(selectedCompanyMetrics.hiresCount) },
                    ].map((item) => (
                      <View key={item.label} style={styles.overviewCard}>
                        <View style={styles.overviewTitleRow}>
                          <Ionicons name={item.icon as any} size={15} color={colors.royal} />
                          <Text style={styles.overviewLabel}>{item.label}</Text>
                        </View>
                        <Text style={styles.overviewValue}>{item.value}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.performanceHeroCard}>
                    <View style={styles.performanceCircle}>
                      <Text style={styles.performanceCircleValue}>
                        {selectedCompanyMetrics.performancePercent}%
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.performanceTitle}>Performance de recrutement</Text>
                      <Text style={styles.performanceSubtitle}>
                        Calculée à partir du nombre de recrutements réalisés par rapport au nombre total
                        d’entretiens de cette entreprise.
                      </Text>
                    </View>
                  </View>
                </SectionCard>

                <SectionCard
                  title="Note de partenariat"
                  subtitle="Lecture qualitative de la relation entreprise"
                >
                  <View style={styles.notePremiumBox}>
                    <AntDesign name="filetext1" size={16} color={colors.royal} />
                    <Text style={styles.notesText}>
                      {selected.partnershipNotes?.trim() ||
                        'Aucune note de partenariat enregistrée pour cette entreprise.'}
                    </Text>
                  </View>
                </SectionCard>

                <SectionCard
                  title="Entretiens liés"
                  subtitle="Suivi direct des entretiens attachés à cette entreprise"
                >
                  {selectedCompanyInterviews.length === 0 ? (
                    <ListEmpty
                      title="Aucun entretien enregistré"
                      subtitle="Cette entreprise n’a pas encore d’entretien dans le système."
                    />
                  ) : (
                    selectedCompanyInterviews.map((item) => {
                      const meta = getInterviewStatusMeta((item as any).status);

                      return (
                        <View key={(item as any).id} style={styles.interviewRow}>
                          <View style={styles.timelineMark} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.interviewTitle}>{(item as any).jobSeekerName}</Text>
                            <Text style={styles.interviewMeta}>
                              {(item as any).jobTitle} • {(item as any).agentName}
                            </Text>
                            <Text style={styles.interviewMeta}>
                              {fmtDateTime((item as any).interviewDate)} • {(item as any).location || 'Lieu non renseigné'}
                            </Text>
                            {!!(item as any).followUpDecision && (
                              <Text style={styles.interviewMeta}>Suite : {(item as any).followUpDecision}</Text>
                            )}
                          </View>

                          <View
                            style={[
                              styles.statusBadge,
                              {
                                backgroundColor: meta.backgroundColor,
                                borderColor: meta.borderColor,
                              },
                            ]}
                          >
                            <Text style={[styles.statusBadgeText, { color: meta.textColor }]}>
                              {meta.label}
                            </Text>
                          </View>
                        </View>
                      );
                    })
                  )}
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
    borderRadius: 30,
    backgroundColor: '#0F172A',
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
    overflow: 'hidden',
    ...shadows.card,
  },
  heroGlowOne: {
    position: 'absolute',
    top: -50,
    right: -20,
    width: 220,
    height: 220,
    borderRadius: 999,
    backgroundColor: 'rgba(59,130,246,0.12)',
  },
  heroGlowTwo: {
    position: 'absolute',
    bottom: -70,
    left: -30,
    width: 200,
    height: 200,
    borderRadius: 999,
    backgroundColor: 'rgba(168,85,247,0.10)',
  },
  heroHeader: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  heroIconBox: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEyebrow: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  heroTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: '900', marginBottom: 8 },
  heroSubtitle: { color: '#CBD5E1', fontSize: 13, lineHeight: 20, fontWeight: '600' },

  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 18 },
  kpiCard: {
    minWidth: '31%',
    flexGrow: 1,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    padding: 14,
    gap: 8,
  },
  kpiValue: { fontSize: 24, fontWeight: '900' },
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
  filterLabel: { color: colors.text, fontWeight: '800', fontSize: 13 },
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

  actionRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', marginTop: 12 },

  loaderBox: { paddingVertical: 30, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loaderText: { color: colors.muted, fontWeight: '700' },

  tableShell: {
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#DCE6F2',
    backgroundColor: '#FFFFFF',
    ...shadows.card,
  },
  tHead: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  th: {
    color: '#E2E8F0',
    fontWeight: '900',
    fontSize: 12,
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  tRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
  },
  tRowAlt: {
    backgroundColor: '#FAFCFF',
  },
  td: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 12,
    paddingHorizontal: 12,
    paddingVertical: 14,
    alignSelf: 'center',
  },
  tdBox: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  tdBoxCenter: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },

  cIndex: { width: 60 },
  cCompany: { width: 290 },
  cSector: { width: 170 },
  cCity: { width: 130 },
  cContact: { width: 170 },
  cEmail: { width: 220 },
  cPhone: { width: 150 },
  cStatus: { width: 170 },
  cInterviews: { width: 110 },
  cHires: { width: 120 },
  cPerf: { width: 120 },
  cActions: { width: 140 },

  mutedCell: { color: '#94A3B8' },

  companyIdentity: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  companyAvatar: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#EAF1FF',
    borderWidth: 1,
    borderColor: '#DCE8FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  companyAvatarText: {
    color: '#1D4ED8',
    fontWeight: '900',
    fontSize: 12,
  },
  companyName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '900',
  },
  companySub: {
    marginTop: 4,
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
  },

  statusBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  statusBadgeText: { fontSize: 12, fontWeight: '900' },

  metricCellValue: {
    color: colors.text,
    fontWeight: '900',
    fontSize: 13,
  },

  perfPill: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  perfText: {
    color: '#6D28D9',
    fontWeight: '900',
    fontSize: 12,
  },

  rowActionBtn: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  rowActionBtnText: {
    color: '#1D4ED8',
    fontWeight: '900',
    fontSize: 12,
  },

  detailHero: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    alignItems: 'flex-start',
  },
  detailLeft: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    flex: 1,
  },
  detailBadgeIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: '#1D4ED8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailName: { color: colors.text, fontSize: 22, fontWeight: '900', flexShrink: 1 },
  detailSub: { color: colors.muted, marginTop: 5, fontWeight: '600' },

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
  overviewTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  overviewLabel: { color: colors.muted, fontWeight: '700', fontSize: 12 },
  overviewValue: { color: colors.text, fontWeight: '900', fontSize: 14, lineHeight: 20 },

  performanceHeroCard: {
    marginTop: 12,
    borderRadius: 20,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 16,
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  performanceCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  performanceCircleValue: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 20,
  },
  performanceTitle: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 16,
    marginBottom: 6,
  },
  performanceSubtitle: {
    color: '#CBD5E1',
    lineHeight: 19,
    fontWeight: '600',
    fontSize: 12,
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

  interviewRow: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF1F8',
  },
  timelineMark: {
    width: 10,
    height: 10,
    borderRadius: 999,
    backgroundColor: colors.royal,
    marginTop: 8,
  },
  interviewTitle: { color: colors.text, fontWeight: '900', fontSize: 15 },
  interviewMeta: { color: colors.muted, marginTop: 4, fontWeight: '600', maxWidth: 260 },
});