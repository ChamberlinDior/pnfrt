import React, { useCallback, useMemo, useRef, useState } from 'react';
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
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';

import AppHeader from '@/components/AppHeader';
import FormField from '@/components/FormField';
import ListEmpty from '@/components/ListEmpty';
import PrimaryButton from '@/components/PrimaryButton';
import SectionCard from '@/components/SectionCard';

import {
  createTrainingProgram,
  enrollManyJobSeekersInTraining,
  fetchTrainings,
  getTrainingStatusMeta,
  sortTrainingsForOperationalView,
} from '@/api/trainings';
import {
  fetchJobSeekers,
  getJobSeekerDisplayCode,
  getJobSeekerStatusMeta,
  sortJobSeekersForOperationalView,
} from '@/api/jobSeekers';
import { fetchAgencies } from '@/api/references';

import { colors, shadows } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

import {
  Agency,
  JobSeekerResponse,
  TrainingProgramResponse,
} from '@/types';

type TrainingForm = {
  title: string;
  customTitle: string;
  description: string;
  location: string;
  startDate: string;
  endDate: string;
  capacity: string;
  status: string;
};

type LinkedTrainingJobSeeker = {
  id: number;
  fullName: string;
  displayCode: string;
  dossierNumber?: string;
  openNumber?: string;
  city?: string;
  primarySkill?: string;
  status?: string;
  agencyName?: string;
  assignedAgentName?: string;
};

type TrainingLinksStorage = Record<number, LinkedTrainingJobSeeker[]>;

const TRAINING_LINKS_STORAGE_KEY = 'pnpe_training_links_v2';

const TRAINING_TITLES = [
  'Refonte du CV professionnel',
  'Préparation à l’entretien d’embauche',
  'Simulation d’entretien',
  'Techniques de présentation personnelle',
  'Renforcement en communication professionnelle',
  'Maîtrise des bases bureautiques',
  'Atelier employabilité PNPE',
  'Mise à niveau métier',
  'Autre',
];

const TRAINING_STATUS_OPTIONS = [
  { value: 'DRAFT', label: 'Brouillon' },
  { value: 'PLANNED', label: 'Planifiée' },
  { value: 'IN_PROGRESS', label: 'En cours' },
  { value: 'COMPLETED', label: 'Terminée' },
  { value: 'CANCELLED', label: 'Annulée' },
];

const GABON_CITIES = [
  'Libreville',
  'Akanda',
  'Owendo',
  'Ntoum',
  'Port-Gentil',
  'Franceville',
  'Moanda',
  'Oyem',
  'Lambaréné',
  'Mouila',
  'Koulamoutou',
  'Tchibanga',
  'Makokou',
  'Bitam',
  'Gamba',
  'Mayumba',
  'Autre',
];

function emptyTrainingForm(): TrainingForm {
  return {
    title: 'Refonte du CV professionnel',
    customTitle: '',
    description: '',
    location: 'Libreville',
    startDate: '',
    endDate: '',
    capacity: '20',
    status: 'PLANNED',
  };
}

function notifySuccess(title: string, message: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

function notifyError(title: string, message: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

function normalizeError(error: any): string {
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

function PersonChip({
  label,
  sublabel,
  selected,
  onPress,
}: {
  label: string;
  sublabel: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.personChip, selected && styles.personChipSelected]}
    >
      <View style={styles.personChipTop}>
        <Ionicons
          name={selected ? 'checkmark-circle' : 'ellipse-outline'}
          size={16}
          color={selected ? colors.success : colors.royal}
        />
        <Text style={[styles.personChipLabel, selected && styles.personChipLabelSelected]}>
          {label}
        </Text>
      </View>
      <Text style={[styles.personChipStatus, selected && styles.personChipStatusSelected]}>
        {sublabel}
      </Text>
    </Pressable>
  );
}

function safeJsonParse(value: string | null): any {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function readTrainingLinksStorage(): TrainingLinksStorage {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return {};
  }

  const parsed = safeJsonParse(window.localStorage.getItem(TRAINING_LINKS_STORAGE_KEY));
  return parsed && typeof parsed === 'object' ? parsed : {};
}

function writeTrainingLinksStorage(value: TrainingLinksStorage) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(TRAINING_LINKS_STORAGE_KEY, JSON.stringify(value));
}

function dedupeLinkedJobSeekers(items: LinkedTrainingJobSeeker[]): LinkedTrainingJobSeeker[] {
  const map = new Map<number, LinkedTrainingJobSeeker>();

  items.forEach((item) => {
    if (!item?.id) return;
    const current = map.get(item.id);
    if (!current) {
      map.set(item.id, item);
      return;
    }

    map.set(item.id, {
      ...current,
      ...item,
      fullName: item.fullName || current.fullName,
      displayCode: item.displayCode || current.displayCode,
    });
  });

  return [...map.values()];
}

function buildLinkedJobSeekerFromJobSeeker(item: JobSeekerResponse): LinkedTrainingJobSeeker {
  const fullName = `${item.firstName || ''} ${item.lastName || ''}`.trim() || 'Demandeur';
  return {
    id: Number(item.id),
    fullName,
    displayCode: getJobSeekerDisplayCode(item),
    dossierNumber: item.dossierNumber,
    openNumber: item.openNumber,
    city: item.city,
    primarySkill: item.primarySkill,
    status: item.status,
    agencyName: item.agencyName,
    assignedAgentName: item.assignedAgentName,
  };
}

function normalizeLinkedJobSeekersFromTraining(training: TrainingProgramResponse): LinkedTrainingJobSeeker[] {
  const rawTraining = training as any;

  const possibleArrays = [
    rawTraining?.jobSeekers,
    rawTraining?.linkedJobSeekers,
    rawTraining?.enrolledJobSeekers,
    rawTraining?.participants,
    Array.isArray(rawTraining?.enrollments)
      ? rawTraining.enrollments.map((entry: any) => entry?.jobSeeker || entry)
      : null,
  ];

  for (const candidate of possibleArrays) {
    if (!Array.isArray(candidate) || candidate.length === 0) continue;

    const normalized = candidate
      .map((item: any) => {
        if (!item) return null;

        const id = Number(item.id ?? item.jobSeekerId ?? item.job_seeker_id);
        if (!id) return null;

        const firstName = item.firstName || item.firstname || item.first_name || '';
        const lastName = item.lastName || item.lastname || item.last_name || '';
        const fullName =
          `${firstName} ${lastName}`.trim() ||
          item.fullName ||
          item.name ||
          'Demandeur';

        const dossierNumber = item.dossierNumber || item.dossier_number;
        const openNumber = item.openNumber || item.open_number;

        return {
          id,
          fullName,
          displayCode:
            dossierNumber || openNumber
              ? `${dossierNumber || ''}${dossierNumber && openNumber ? ' • ' : ''}${openNumber || ''}`
              : `ID ${id}`,
          dossierNumber,
          openNumber,
          city: item.city,
          primarySkill: item.primarySkill || item.primary_skill,
          status: item.status,
          agencyName: item.agencyName || item.agency_name,
          assignedAgentName: item.assignedAgentName || item.assigned_agent_name,
        } as LinkedTrainingJobSeeker;
      })
      .filter(Boolean) as LinkedTrainingJobSeeker[];

    if (normalized.length > 0) {
      return dedupeLinkedJobSeekers(normalized);
    }
  }

  return [];
}

function fallbackLinkedJobSeekersFromJobSeekers(
  training: TrainingProgramResponse,
  allJobSeekers: JobSeekerResponse[],
  expectedCount: number
): LinkedTrainingJobSeeker[] {
  if (expectedCount <= 0) return [];

  const agencyName = (training.agencyName || '').trim().toLowerCase();
  const trainerName = (training.trainerName || '').trim().toLowerCase();

  const oriented = allJobSeekers.filter((item) => {
    const status = (item.status || '').toUpperCase();
    if (!['TRAINING_ORIENTED', 'TRAINING_IN_PROGRESS'].includes(status)) {
      return false;
    }

    if (agencyName) {
      const jobSeekerAgency = (item.agencyName || '').trim().toLowerCase();
      if (jobSeekerAgency && jobSeekerAgency !== agencyName) {
        return false;
      }
    }

    if (trainerName) {
      const counselor = (item.assignedAgentName || '').trim().toLowerCase();
      if (counselor && counselor !== trainerName) {
        return false;
      }
    }

    return true;
  });

  return dedupeLinkedJobSeekers(
    oriented
      .slice(0, expectedCount)
      .map(buildLinkedJobSeekerFromJobSeeker)
  );
}

function mergeTrainingLinks(
  training: TrainingProgramResponse,
  storedLinks: TrainingLinksStorage,
  memoryLinks: TrainingLinksStorage,
  allJobSeekers: JobSeekerResponse[]
): LinkedTrainingJobSeeker[] {
  const apiLinks = normalizeLinkedJobSeekersFromTraining(training);
  const localLinks = storedLinks[Number(training.id)] || [];
  const liveMemoryLinks = memoryLinks[Number(training.id)] || [];

  const merged = dedupeLinkedJobSeekers([...apiLinks, ...localLinks, ...liveMemoryLinks]);

  if (merged.length > 0) {
    return merged;
  }

  const expectedCount = Number((training as any).enrollmentCount || 0);
  return fallbackLinkedJobSeekersFromJobSeekers(training, allJobSeekers, expectedCount);
}

export default function TrainingsScreen({ navigation }: any) {
  const { session } = useAuth();

  const memoryTrainingLinksRef = useRef<TrainingLinksStorage>({});

  const isAdminView =
    session?.role === 'ROLE_ADMIN_CENTRAL' ||
    session?.role === 'ROLE_SUPER_ADMIN' ||
    session?.role === 'ROLE_DG' ||
    session?.role === 'ROLE_RESPONSABLE_AGENCE';

  const [items, setItems] = useState<TrainingProgramResponse[]>([]);
  const [jobSeekers, setJobSeekers] = useState<JobSeekerResponse[]>([]);
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [connectedJobSeekerIds, setConnectedJobSeekerIds] = useState<number[]>([]);
  const [linkedJobSeekersByTrainingId, setLinkedJobSeekersByTrainingId] = useState<Record<number, LinkedTrainingJobSeeker[]>>({});

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creatingProgram, setCreatingProgram] = useState(false);

  const [selected, setSelected] = useState<TrainingProgramResponse | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [portfolioSearch, setPortfolioSearch] = useState('');

  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [trainingForm, setTrainingForm] = useState<TrainingForm>(emptyTrainingForm());
  const [selectedJobSeekerIds, setSelectedJobSeekerIds] = useState<number[]>([]);

  const clearFeedback = () => {
    setSuccessMessage('');
    setErrorMessage('');
  };

  const rawSessionAgencyId =
    session?.agencyId ??
    (session as any)?.agency?.id ??
    null;

  const rawSessionAgencyName =
    session?.agencyName ??
    (session as any)?.agency?.name ??
    null;

  const resolvedAgencyId = useMemo(() => {
    if (rawSessionAgencyId !== undefined && rawSessionAgencyId !== null && rawSessionAgencyId !== '') {
      return Number(rawSessionAgencyId);
    }

    if (rawSessionAgencyName && agencies.length > 0) {
      const normalizedAgencyName = String(rawSessionAgencyName).trim().toLowerCase();

      const match = agencies.find(
        (agency) => (agency.name || '').trim().toLowerCase() === normalizedAgencyName
      );

      if (match?.id !== undefined && match?.id !== null) {
        return Number(match.id);
      }
    }

    return undefined;
  }, [rawSessionAgencyId, rawSessionAgencyName, agencies]);

  const resolvedAgencyName = useMemo(() => {
    if (rawSessionAgencyName && String(rawSessionAgencyName).trim()) {
      return String(rawSessionAgencyName).trim();
    }

    if (resolvedAgencyId !== undefined && resolvedAgencyId !== null && agencies.length > 0) {
      const match = agencies.find((agency) => Number(agency.id) === Number(resolvedAgencyId));
      return match?.name || 'Agence non renseignée';
    }

    return 'Agence non renseignée';
  }, [rawSessionAgencyName, agencies, resolvedAgencyId]);

  const loadConnectedJobSeekers = useCallback(async (allJobSeekers: JobSeekerResponse[]) => {
    if (!session?.agentProfileId || !session?.fullName) {
      setConnectedJobSeekerIds([]);
      return;
    }

    const myName = session.fullName.trim().toLowerCase();

    const possibleIds = allJobSeekers
      .filter((item) => (item.assignedAgentName || '').trim().toLowerCase() === myName)
      .map((item) => item.id);

    setConnectedJobSeekerIds(possibleIds);
  }, [session]);

  const loadAll = useCallback(async () => {
    clearFeedback();
    setLoading(true);

    try {
      const [trainingsResult, jobSeekersResult, agenciesResult] =
        await Promise.allSettled([
          fetchTrainings(),
          fetchJobSeekers(),
          fetchAgencies(),
        ]);

      let normalizedTrainings: TrainingProgramResponse[] = [];
      let orderedJobSeekers: JobSeekerResponse[] = [];

      if (trainingsResult.status === 'fulfilled') {
        normalizedTrainings = Array.isArray(trainingsResult.value)
          ? trainingsResult.value
          : Array.isArray((trainingsResult.value as any)?.data)
          ? (trainingsResult.value as any).data
          : [];
        setItems(normalizedTrainings);
      } else {
        setItems([]);
        setErrorMessage(
          `Impossible de charger les formations. ${normalizeError(trainingsResult.reason)}`
        );
      }

      if (jobSeekersResult.status === 'fulfilled') {
        const normalized = Array.isArray(jobSeekersResult.value)
          ? jobSeekersResult.value
          : Array.isArray((jobSeekersResult.value as any)?.data)
          ? (jobSeekersResult.value as any).data
          : [];
        orderedJobSeekers = sortJobSeekersForOperationalView(normalized);
        setJobSeekers(orderedJobSeekers);
        await loadConnectedJobSeekers(orderedJobSeekers);
      } else {
        setJobSeekers([]);
        setConnectedJobSeekerIds([]);
      }

      if (agenciesResult.status === 'fulfilled') {
        const normalized = Array.isArray(agenciesResult.value)
          ? agenciesResult.value
          : Array.isArray((agenciesResult.value as any)?.data)
          ? (agenciesResult.value as any).data
          : [];
        setAgencies(normalized);
      } else {
        setAgencies([]);
      }

      const storedLinks = readTrainingLinksStorage();
      const nextLinksMap: Record<number, LinkedTrainingJobSeeker[]> = {};

      normalizedTrainings.forEach((training) => {
        const trainingId = Number(training.id);
        nextLinksMap[trainingId] = mergeTrainingLinks(
          training,
          storedLinks,
          memoryTrainingLinksRef.current,
          orderedJobSeekers
        );
      });

      setLinkedJobSeekersByTrainingId(nextLinksMap);

      memoryTrainingLinksRef.current = {
        ...memoryTrainingLinksRef.current,
        ...nextLinksMap,
      };

      if (Object.keys(nextLinksMap).length > 0) {
        const mergedStorage: TrainingLinksStorage = { ...storedLinks };
        Object.entries(nextLinksMap).forEach(([key, value]) => {
          if (value.length > 0) {
            mergedStorage[Number(key)] = value;
          }
        });
        writeTrainingLinksStorage(mergedStorage);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadConnectedJobSeekers]);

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
    const planned = items.filter((item) => (item.status || '').toUpperCase() === 'PLANNED').length;
    const inProgress = items.filter((item) => (item.status || '').toUpperCase() === 'IN_PROGRESS').length;
    const completed = items.filter((item) => (item.status || '').toUpperCase() === 'COMPLETED').length;
    const cancelled = items.filter((item) => (item.status || '').toUpperCase() === 'CANCELLED').length;
    const totalEnrollments = items.reduce((sum, item) => {
      const localCount = linkedJobSeekersByTrainingId[Number(item.id)]?.length || 0;
      return sum + Math.max(Number(item.enrollmentCount || 0), localCount);
    }, 0);

    return { total, planned, inProgress, completed, cancelled, totalEnrollments };
  }, [items, linkedJobSeekersByTrainingId]);

  const filteredItems = useMemo(() => {
    const normalizedKeyword = keyword.trim().toLowerCase();

    return items.filter((item) => {
      const linkedNames = (linkedJobSeekersByTrainingId[Number(item.id)] || [])
        .map((person) => `${person.fullName} ${person.displayCode} ${person.city || ''} ${person.primarySkill || ''}`.toLowerCase())
        .join(' ');

      const matchesKeyword =
        !normalizedKeyword ||
        (item.title || '').toLowerCase().includes(normalizedKeyword) ||
        (item.description || '').toLowerCase().includes(normalizedKeyword) ||
        (item.trainerName || '').toLowerCase().includes(normalizedKeyword) ||
        (item.location || '').toLowerCase().includes(normalizedKeyword) ||
        (item.agencyName || '').toLowerCase().includes(normalizedKeyword) ||
        linkedNames.includes(normalizedKeyword);

      const matchesStatus =
        statusFilter === 'ALL' || (item.status || '').toUpperCase() === statusFilter;

      return matchesKeyword && matchesStatus;
    });
  }, [items, keyword, statusFilter, linkedJobSeekersByTrainingId]);

  const orderedItems = useMemo(
    () => sortTrainingsForOperationalView(filteredItems),
    [filteredItems]
  );

  const connectedJobSeekers = useMemo(() => {
    return jobSeekers.filter((item) => connectedJobSeekerIds.includes(item.id));
  }, [jobSeekers, connectedJobSeekerIds]);

  const eligibleConnectedJobSeekers = useMemo(() => {
    return connectedJobSeekers.filter((item) => {
      const status = (item.status || '').toUpperCase();
      return [
        'ACTIVE',
        'ACTION_PLAN_DEFINED',
        'IN_PROCESS',
        'TRAINING_ORIENTED',
        'PENDING_VALIDATION',
      ].includes(status);
    });
  }, [connectedJobSeekers]);

  const filteredEligibleConnectedJobSeekers = useMemo(() => {
    const q = portfolioSearch.trim().toLowerCase();

    if (!q) return eligibleConnectedJobSeekers;

    return eligibleConnectedJobSeekers.filter((item) => {
      const fullName = `${item.firstName || ''} ${item.lastName || ''}`.trim().toLowerCase();
      const code = getJobSeekerDisplayCode(item).toLowerCase();
      const city = (item.city || '').toLowerCase();
      const skill = (item.primarySkill || '').toLowerCase();

      return (
        fullName.includes(q) ||
        code.includes(q) ||
        city.includes(q) ||
        skill.includes(q)
      );
    });
  }, [eligibleConnectedJobSeekers, portfolioSearch]);

  const selectedJobSeekersDetails = useMemo(() => {
    return eligibleConnectedJobSeekers.filter((item) => selectedJobSeekerIds.includes(item.id));
  }, [eligibleConnectedJobSeekers, selectedJobSeekerIds]);

  const selectedTrainingLinkedJobSeekers = useMemo(() => {
    if (!selected?.id) return [];
    return linkedJobSeekersByTrainingId[Number(selected.id)] || [];
  }, [linkedJobSeekersByTrainingId, selected]);

  const toggleSelectedJobSeeker = (jobSeekerId: number) => {
    setSelectedJobSeekerIds((prev) =>
      prev.includes(jobSeekerId)
        ? prev.filter((id) => id !== jobSeekerId)
        : [...prev, jobSeekerId]
    );
  };

  const submitCreateProgram = async () => {
    clearFeedback();

    const finalTitle =
      trainingForm.title === 'Autre'
        ? trainingForm.customTitle.trim()
        : trainingForm.title.trim();

    if (!finalTitle) {
      const message = 'Le titre de la formation est obligatoire.';
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    if (!trainingForm.startDate) {
      const message = 'La date de début est obligatoire.';
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    if (selectedJobSeekerIds.length === 0) {
      const message = 'Tu dois sélectionner au moins un demandeur à mettre en formation.';
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    if (resolvedAgencyId === undefined || resolvedAgencyId === null) {
      const message = "Impossible d’identifier automatiquement l’agence du conseiller connecté.";
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    setCreatingProgram(true);

    try {
      const payload = {
        title: finalTitle,
        description: trainingForm.description.trim() || undefined,
        trainerName: session?.fullName || undefined,
        location: trainingForm.location.trim() || undefined,
        startDate: trainingForm.startDate || undefined,
        endDate: trainingForm.endDate || undefined,
        capacity: trainingForm.capacity ? Number(trainingForm.capacity) : undefined,
        status: trainingForm.status || undefined,
        agencyId: resolvedAgencyId,
      };

      const created = await createTrainingProgram(payload);

      await enrollManyJobSeekersInTraining(
        Number(created.id),
        selectedJobSeekerIds
      );

      const createdTrainingId = Number(created.id);
      const linkedSnapshots = dedupeLinkedJobSeekers(
        selectedJobSeekersDetails.map(buildLinkedJobSeekerFromJobSeeker)
      );

      memoryTrainingLinksRef.current = {
        ...memoryTrainingLinksRef.current,
        [createdTrainingId]: linkedSnapshots,
      };

      setLinkedJobSeekersByTrainingId((prev) => {
        const next = {
          ...prev,
          [createdTrainingId]: linkedSnapshots,
        };

        const storage = readTrainingLinksStorage();
        storage[createdTrainingId] = linkedSnapshots;
        writeTrainingLinksStorage(storage);

        return next;
      });

      setSuccessMessage('La formation et les orientations ont été enregistrées avec succès.');
      notifySuccess(
        'Formation créée',
        `"${created?.title || 'La formation'}" a bien été créée et ${selectedJobSeekerIds.length} demandeur(s) ont été orienté(s).`
      );

      await loadAll();

      setShowCreateModal(false);
      setTrainingForm(emptyTrainingForm());
      setSelectedJobSeekerIds([]);
      setPortfolioSearch('');
    } catch (error: any) {
      const message = normalizeError(error);
      setErrorMessage(message);
      notifyError('Erreur de création', message);
    } finally {
      setCreatingProgram(false);
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Formations"
        subtitle="Le conseiller décide, dans son portefeuille, quels demandeurs doivent être mis en remise à niveau."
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
              <MaterialCommunityIcons name="school-outline" size={22} color="#FFFFFF" />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>PNPE • MODULE FORMATIONS</Text>
              <Text style={styles.heroTitle}>Formations créées et personnes orientées</Text>
              <Text style={styles.heroSubtitle}>
                Cette page affiche les formations déjà planifiées, les volumes orientés, les personnes effectivement liées
                à chaque programme, et permet au conseiller de créer une nouvelle formation en choisissant directement les demandeurs concernés.
              </Text>
            </View>
          </View>

          <View style={styles.kpiGrid}>
            <View style={styles.kpiCard}>
              <Ionicons name="school-outline" size={18} color="#FFFFFF" />
              <Text style={styles.kpiValue}>{stats.total}</Text>
              <Text style={styles.kpiLabel}>Formations</Text>
            </View>

            <View style={styles.kpiCard}>
              <Ionicons name="calendar-outline" size={18} color="#FCD34D" />
              <Text style={[styles.kpiValue, { color: '#FCD34D' }]}>{stats.planned}</Text>
              <Text style={styles.kpiLabel}>Planifiées</Text>
            </View>

            <View style={styles.kpiCard}>
              <Ionicons name="play-circle-outline" size={18} color="#67E8F9" />
              <Text style={[styles.kpiValue, { color: '#67E8F9' }]}>{stats.inProgress}</Text>
              <Text style={styles.kpiLabel}>En cours</Text>
            </View>

            <View style={styles.kpiCard}>
              <Ionicons name="checkmark-done-outline" size={18} color="#86EFAC" />
              <Text style={[styles.kpiValue, { color: '#86EFAC' }]}>{stats.completed}</Text>
              <Text style={styles.kpiLabel}>Terminées</Text>
            </View>

            <View style={styles.kpiCard}>
              <Ionicons name="people-outline" size={18} color="#C4B5FD" />
              <Text style={[styles.kpiValue, { color: '#C4B5FD' }]}>{stats.totalEnrollments}</Text>
              <Text style={styles.kpiLabel}>Liés / orientés</Text>
            </View>
          </View>
        </View>

        <View style={styles.infoBanner}>
          <Ionicons name="business-outline" size={16} color={colors.royal} />
          <Text style={styles.infoBannerText}>
            Session agence : {resolvedAgencyName} • ID : {resolvedAgencyId ?? 'Non trouvé'}
          </Text>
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
          title={isAdminView ? 'Pilotage stratégique des formations' : 'Pilotage conseiller des formations'}
          subtitle="Recherche, lecture claire des formations créées, et orientation ciblée."
        >
          <View style={styles.filtersGrid}>
            <FormField
              label="Recherche"
              value={keyword}
              onChangeText={setKeyword}
              placeholder="Titre, formateur, lieu, demandeur lié..."
            />

            <View style={styles.filterBlock}>
              <SmallSectionTitle icon="layers-outline" title="Statut" />
              <View style={styles.pickerShell}>
                <Picker selectedValue={statusFilter} onValueChange={(value) => setStatusFilter(String(value))}>
                  <Picker.Item label="Tous" value="ALL" />
                  {TRAINING_STATUS_OPTIONS.map((item) => (
                    <Picker.Item key={item.value} label={item.label} value={item.value} />
                  ))}
                </Picker>
              </View>
            </View>
          </View>

          <View style={styles.actionRow}>
            <PrimaryButton label="➕ Nouvelle formation ciblée" onPress={() => setShowCreateModal(true)} />
          </View>
        </SectionCard>

        <SectionCard
          title="Liste des formations et personnes réellement liées"
          subtitle="Ici apparaissent les formations existantes avec leur état, leur formateur, leur agence, leur volume, et les demandeurs d’emploi affectés."
        >
          {loading ? (
            <View style={styles.loaderBox}>
              <ActivityIndicator size="large" color={colors.royal} />
              <Text style={styles.loaderText}>Chargement des formations...</Text>
            </View>
          ) : orderedItems.length === 0 ? (
            <ListEmpty
              title="Aucune formation trouvée"
              subtitle="La liste est vide ou le backend n’a pas retourné les formations."
            />
          ) : (
            orderedItems.map((item) => {
              const meta = getTrainingStatusMeta(item.status);
              const linkedPeople = linkedJobSeekersByTrainingId[Number(item.id)] || [];
              const effectiveEnrollmentCount = Math.max(Number(item.enrollmentCount || 0), linkedPeople.length);

              return (
                <Pressable key={item.id} style={styles.rowCard} onPress={() => setSelected(item)}>
                  <View style={styles.rowGlowTop} />

                  <View style={styles.rowTop}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.titleRow}>
                        <MaterialCommunityIcons name="school-outline" size={18} color={colors.royal} />
                        <Text style={styles.name}>{item.title}</Text>
                      </View>

                      <Text style={styles.meta}>
                        Formateur : {item.trainerName || session?.fullName || 'Non renseigné'}
                      </Text>
                      <Text style={styles.meta}>
                        {item.location || 'Lieu non renseigné'} • {item.startDate || 'Début ?'} → {item.endDate || 'Fin ?'}
                      </Text>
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
                      <Text style={[styles.statusBadgeText, { color: meta.textColor }]}>{meta.label}</Text>
                    </View>
                  </View>

                  <View style={styles.labelsWrap}>
                    <CompactLabel icon="business-outline" text={item.agencyName || resolvedAgencyName} />
                    <CompactLabel icon="people-outline" text={`Orientés : ${effectiveEnrollmentCount}`} />
                    <CompactLabel icon="albums-outline" text={`Capacité : ${item.capacity || 0}`} />
                  </View>

                  <View style={styles.linkedPreviewSection}>
                    <View style={styles.linkedPreviewHeader}>
                      <Ionicons name="people-circle-outline" size={16} color={colors.royal} />
                      <Text style={styles.linkedPreviewTitle}>Demandeurs liés</Text>
                    </View>

                    {linkedPeople.length === 0 ? (
                      <Text style={styles.linkedPreviewEmpty}>
                        Aucun demandeur visible dans cette formation pour le moment.
                      </Text>
                    ) : (
                      <View style={styles.linkedPreviewChips}>
                        {linkedPeople.slice(0, 3).map((person) => (
                          <View key={person.id} style={styles.linkedPreviewChip}>
                            <Text style={styles.linkedPreviewChipText}>
                              {person.fullName}
                            </Text>
                          </View>
                        ))}

                        {linkedPeople.length > 3 ? (
                          <View style={styles.linkedPreviewMoreChip}>
                            <Text style={styles.linkedPreviewMoreChipText}>
                              +{linkedPeople.length - 3}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    )}
                  </View>

                  <View style={styles.openBox}>
                    <Feather name="arrow-up-right" size={16} color={colors.royal} />
                    <Text style={styles.openText}>Ouvrir la fiche formation</Text>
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
            title="Créer une formation ciblée"
            subtitle="Le conseiller crée un programme et choisit les demandeurs à former."
            rightLabel="Fermer"
            onRightPress={() => setShowCreateModal(false)}
          />

          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <SectionCard
              title="Paramètres de la formation"
              subtitle="Le formateur et l’agence sont automatiquement pris depuis la session du conseiller."
            >
              <View style={styles.infoBanner}>
                <Ionicons name="person-circle-outline" size={16} color={colors.royal} />
                <Text style={styles.infoBannerText}>
                  Formateur : {session?.fullName || 'Utilisateur connecté'} •
                  Agence : {resolvedAgencyName} •
                  ID agence : {resolvedAgencyId ?? 'Non trouvé'}
                </Text>
              </View>

              <View style={styles.filtersGrid}>
                <View style={styles.filterBlock}>
                  <SmallSectionTitle icon="book-outline" title="Intitulé" />
                  <View style={styles.pickerShell}>
                    <Picker
                      selectedValue={trainingForm.title}
                      onValueChange={(value) => setTrainingForm((prev) => ({ ...prev, title: String(value) }))}
                    >
                      {TRAINING_TITLES.map((item) => (
                        <Picker.Item key={item} label={item} value={item} />
                      ))}
                    </Picker>
                  </View>
                </View>

                {trainingForm.title === 'Autre' ? (
                  <FormField
                    label="Intitulé personnalisé"
                    value={trainingForm.customTitle}
                    onChangeText={(text) => setTrainingForm((prev) => ({ ...prev, customTitle: text }))}
                    placeholder="Ex : Atelier intensif de repositionnement"
                  />
                ) : null}

                <FormField
                  label="Description"
                  value={trainingForm.description}
                  onChangeText={(text) => setTrainingForm((prev) => ({ ...prev, description: text }))}
                  placeholder="Objectif, contenu, pourquoi ces personnes doivent être remises à niveau"
                  multiline
                />

                <View style={styles.filterBlock}>
                  <SmallSectionTitle icon="location-outline" title="Lieu" />
                  <View style={styles.pickerShell}>
                    <Picker
                      selectedValue={trainingForm.location}
                      onValueChange={(value) => setTrainingForm((prev) => ({ ...prev, location: String(value) }))}
                    >
                      {GABON_CITIES.map((item) => (
                        <Picker.Item key={item} label={item} value={item} />
                      ))}
                    </Picker>
                  </View>
                </View>

                <FormField
                  label="Date début"
                  value={trainingForm.startDate}
                  onChangeText={(text) => setTrainingForm((prev) => ({ ...prev, startDate: text }))}
                  placeholder="YYYY-MM-DD"
                />

                <FormField
                  label="Date fin"
                  value={trainingForm.endDate}
                  onChangeText={(text) => setTrainingForm((prev) => ({ ...prev, endDate: text }))}
                  placeholder="YYYY-MM-DD"
                />

                <FormField
                  label="Capacité"
                  value={trainingForm.capacity}
                  onChangeText={(text) => setTrainingForm((prev) => ({ ...prev, capacity: text }))}
                  placeholder="20"
                  keyboardType="numeric"
                />

                <View style={styles.filterBlock}>
                  <SmallSectionTitle icon="flag-outline" title="Statut" />
                  <View style={styles.pickerShell}>
                    <Picker
                      selectedValue={trainingForm.status}
                      onValueChange={(value) => setTrainingForm((prev) => ({ ...prev, status: String(value) }))}
                    >
                      {TRAINING_STATUS_OPTIONS.map((item) => (
                        <Picker.Item key={item.value} label={item.label} value={item.value} />
                      ))}
                    </Picker>
                  </View>
                </View>
              </View>
            </SectionCard>

            <SectionCard
              title="Demandeurs que le conseiller décide de former"
              subtitle="La liste vient du portefeuille du conseiller, et permet une sélection multiple."
            >
              <View style={styles.selectionStatsRow}>
                <Text style={styles.selectionStatsText}>Disponibles : {filteredEligibleConnectedJobSeekers.length}</Text>
                <Text style={styles.selectionStatsText}>Choisis : {selectedJobSeekerIds.length}</Text>
              </View>

              <FormField
                label="Recherche dans mon portefeuille"
                value={portfolioSearch}
                onChangeText={setPortfolioSearch}
                placeholder="Nom, dossier, ville, compétence..."
              />

              <View style={styles.peopleList}>
                {filteredEligibleConnectedJobSeekers.map((item) => {
                  const fullName = `${item.firstName || ''} ${item.lastName || ''}`.trim();
                  const statusMeta = getJobSeekerStatusMeta(item.status);

                  return (
                    <PersonChip
                      key={item.id}
                      label={`${fullName} • ${item.dossierNumber || ''} • ${getJobSeekerDisplayCode(item)}`}
                      sublabel={`${statusMeta.label} • ${item.city || 'Ville ?'}`}
                      selected={selectedJobSeekerIds.includes(item.id)}
                      onPress={() => toggleSelectedJobSeeker(item.id)}
                    />
                  );
                })}
              </View>

              {selectedJobSeekersDetails.length > 0 ? (
                <View style={styles.selectedPeoplePreviewBlock}>
                  <Text style={styles.selectedPeoplePreviewTitle}>Affectation prévue</Text>
                  <View style={styles.selectedPeoplePreviewList}>
                    {selectedJobSeekersDetails.map((item) => (
                      <View key={item.id} style={styles.selectedPeoplePreviewChip}>
                        <Text style={styles.selectedPeoplePreviewChipText}>
                          {`${item.firstName || ''} ${item.lastName || ''}`.trim()}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              <View style={styles.actionRow}>
                <PrimaryButton
                  label="✅ Créer la formation et affecter"
                  onPress={submitCreateProgram}
                  loading={creatingProgram}
                />
                <PrimaryButton
                  label="↺ Réinitialiser"
                  variant="outline"
                  onPress={() => {
                    setTrainingForm(emptyTrainingForm());
                    setSelectedJobSeekerIds([]);
                    setPortfolioSearch('');
                    clearFeedback();
                  }}
                />
              </View>
            </SectionCard>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={!!selected} animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={styles.container}>
          <AppHeader
            title={selected?.title || 'Fiche formation'}
            subtitle="Lecture détaillée de la formation sélectionnée"
            rightLabel="Fermer"
            onRightPress={() => setSelected(null)}
          />

          <ScrollView contentContainerStyle={styles.content}>
            {selected ? (
              <>
                <SectionCard
                  title="Fiche formation"
                  subtitle="Vue détaillée du programme, du portage agence et des volumes orientés."
                >
                  <View style={styles.detailGrid}>
                    <Text style={styles.detailLine}>Titre : {selected.title || 'Non renseigné'}</Text>
                    <Text style={styles.detailLine}>Description : {selected.description || 'Non renseignée'}</Text>
                    <Text style={styles.detailLine}>Formateur : {selected.trainerName || 'Non renseigné'}</Text>
                    <Text style={styles.detailLine}>Agence : {selected.agencyName || resolvedAgencyName}</Text>
                    <Text style={styles.detailLine}>Lieu : {selected.location || 'Non renseigné'}</Text>
                    <Text style={styles.detailLine}>Début : {selected.startDate || 'Non renseigné'}</Text>
                    <Text style={styles.detailLine}>Fin : {selected.endDate || 'Non renseignée'}</Text>
                    <Text style={styles.detailLine}>Capacité : {selected.capacity || 0}</Text>
                    <Text style={styles.detailLine}>
                      Orientés : {Math.max(Number(selected.enrollmentCount || 0), selectedTrainingLinkedJobSeekers.length)}
                    </Text>
                  </View>
                </SectionCard>

                <SectionCard
                  title="Demandeurs d’emploi liés à cette formation"
                  subtitle="Cette zone montre les personnes réellement orientées dans ce programme."
                >
                  {selectedTrainingLinkedJobSeekers.length === 0 ? (
                    <ListEmpty
                      title="Aucun demandeur visible"
                      subtitle="La relation détaillée n’a pas été renvoyée par le backend et aucun fallback exploitable n’a été reconstitué."
                    />
                  ) : (
                    <View style={styles.detailPeopleList}>
                      {selectedTrainingLinkedJobSeekers.map((person) => {
                        const meta = getJobSeekerStatusMeta(person.status);

                        return (
                          <View key={person.id} style={styles.detailPersonCard}>
                            <View style={styles.detailPersonTop}>
                              <View style={styles.detailPersonAvatar}>
                                <Text style={styles.detailPersonAvatarText}>
                                  {`${person.fullName?.split(' ')[0]?.[0] || ''}${person.fullName?.split(' ').slice(-1)[0]?.[0] || ''}`.toUpperCase()}
                                </Text>
                              </View>

                              <View style={{ flex: 1 }}>
                                <Text style={styles.detailPersonName}>{person.fullName}</Text>
                                <Text style={styles.detailPersonMeta}>{person.displayCode}</Text>
                                <Text style={styles.detailPersonMeta}>
                                  {person.city || 'Ville non renseignée'} • {person.primarySkill || 'Compétence non renseignée'}
                                </Text>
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

                            <View style={styles.detailPersonFooter}>
                              <View style={styles.detailMiniPill}>
                                <Ionicons name="business-outline" size={13} color={colors.royal} />
                                <Text style={styles.detailMiniPillText}>
                                  {person.agencyName || 'Agence non renseignée'}
                                </Text>
                              </View>

                              <View style={styles.detailMiniPill}>
                                <Ionicons name="person-outline" size={13} color={colors.royal} />
                                <Text style={styles.detailMiniPillText}>
                                  {person.assignedAgentName || 'Conseiller non assigné'}
                                </Text>
                              </View>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </SectionCard>
              </>
            ) : null}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 40,
  },
  hero: {
    backgroundColor: colors.royal,
    borderRadius: 24,
    padding: 18,
    gap: 16,
    ...shadows.md,
  },
  heroHeader: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
  },
  heroIconBox: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEyebrow: {
    color: '#DBEAFE',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 6,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  heroSubtitle: {
    color: '#E2E8F0',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 6,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  kpiCard: {
    flexGrow: 1,
    minWidth: '30%',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    gap: 6,
  },
  kpiValue: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
  },
  kpiLabel: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
  },
  feedbackSuccess: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  feedbackSuccessText: {
    flex: 1,
    color: '#047857',
    fontWeight: '700',
  },
  feedbackError: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  feedbackErrorText: {
    flex: 1,
    color: '#B91C1C',
    fontWeight: '700',
  },
  filtersGrid: {
    gap: 14,
  },
  filterBlock: {
    gap: 8,
  },
  pickerShell: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 8,
  },
  loaderBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    gap: 10,
  },
  loaderText: {
    color: '#475569',
    fontWeight: '700',
  },
  rowCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    ...shadows.sm,
  },
  rowGlowTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: '#DBEAFE',
  },
  rowTop: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  titleRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    marginBottom: 8,
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  meta: {
    color: '#475569',
    fontSize: 13,
    lineHeight: 18,
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  labelsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  inlineLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  inlineLabelText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
  linkedPreviewSection: {
    gap: 8,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#DCE8FA',
    borderRadius: 16,
    padding: 12,
  },
  linkedPreviewHeader: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  linkedPreviewTitle: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '800',
  },
  linkedPreviewEmpty: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
  },
  linkedPreviewChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  linkedPreviewChip: {
    backgroundColor: '#EEF4FF',
    borderWidth: 1,
    borderColor: '#CFE0FF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  linkedPreviewChipText: {
    color: '#1D4ED8',
    fontSize: 12,
    fontWeight: '700',
  },
  linkedPreviewMoreChip: {
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  linkedPreviewMoreChipText: {
    color: '#6D28D9',
    fontSize: 12,
    fontWeight: '800',
  },
  openBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  openText: {
    color: colors.royal,
    fontWeight: '800',
  },
  infoBanner: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: '#EEF4FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  infoBannerText: {
    flex: 1,
    color: '#1E3A8A',
    fontWeight: '700',
    fontSize: 13,
    lineHeight: 18,
  },
  sectionMiniTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionMiniTitle: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 13,
  },
  selectionStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  selectionStatsText: {
    color: '#475569',
    fontWeight: '700',
    fontSize: 12,
  },
  peopleList: {
    gap: 10,
  },
  personChip: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 6,
  },
  personChipSelected: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  personChipTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  personChipLabel: {
    flex: 1,
    color: '#0F172A',
    fontWeight: '800',
  },
  personChipLabelSelected: {
    color: '#166534',
  },
  personChipStatus: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '600',
  },
  personChipStatusSelected: {
    color: '#166534',
  },
  selectedPeoplePreviewBlock: {
    gap: 8,
    backgroundColor: '#F8FAFF',
    borderColor: '#DCE8FA',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  selectedPeoplePreviewTitle: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 13,
  },
  selectedPeoplePreviewList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectedPeoplePreviewChip: {
    backgroundColor: '#EEF4FF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CFE0FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  selectedPeoplePreviewChipText: {
    color: '#1D4ED8',
    fontWeight: '700',
    fontSize: 12,
  },
  detailGrid: {
    gap: 10,
  },
  detailLine: {
    color: '#334155',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  detailPeopleList: {
    gap: 12,
  },
  detailPersonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 12,
  },
  detailPersonTop: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  detailPersonAvatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E9F1FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailPersonAvatarText: {
    color: colors.royal,
    fontSize: 14,
    fontWeight: '900',
  },
  detailPersonName: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '900',
  },
  detailPersonMeta: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
    marginTop: 3,
  },
  detailPersonFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  detailMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  detailMiniPillText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
});