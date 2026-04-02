import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';

import AppHeader from '@/components/AppHeader';
import SectionCard from '@/components/SectionCard';
import FormField from '@/components/FormField';
import PrimaryButton from '@/components/PrimaryButton';

import { useAuth } from '@/context/AuthContext';
import { colors, shadows } from '@/constants/theme';
import { roleTitle } from '@/utils/roles';
import { Agency, Department, RoleReference, AdminManagedUser } from '@/types';
import {
  createAgency,
  createUserByAdmin,
  fetchAdminAgencies,
  fetchAdminRoles,
  fetchAgencyDepartmentsByAdmin,
  fetchAgencyUsersByAdmin,
} from '@/api/admin';

type AgencyFormState = {
  city: string;
  province: string;
  agencyNameInput: string;
  agencyTemplateLabel: string;
  code: string;
  address: string;
  headquarters: boolean;
  active: boolean;
};

type UserFormState = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  profilePhotoUrl: string;
  jobTitle: string;
  password: string;
  roleName: string;
  agencyId: string;
  departmentId: string;
  createAgentProfile: boolean;
  agentCode: string;
  counselor: boolean;
  specialty: string;
  monthlyTargetInsertions: string;
  monthlyTargetInterviews: string;
};

type AgencySuggestion = {
  id: string;
  city: string;
  province: string;
  label: string;
  seedName: string;
  codePrefix: string;
  addressHint: string;
};

type JobOption = {
  label: string;
  value: string;
};

const GABON_CITY_TO_PROVINCE: Record<string, string> = {
  'Libreville': 'Estuaire',
  'Akanda': 'Estuaire',
  'Owendo': 'Estuaire',
  'Ntoum': 'Estuaire',
  'Port-Gentil': 'Ogooué-Maritime',
  'Franceville': 'Haut-Ogooué',
  'Moanda': 'Haut-Ogooué',
  'Oyem': 'Woleu-Ntem',
  'Bitam': 'Woleu-Ntem',
  'Lambaréné': 'Moyen-Ogooué',
  'Mouila': 'Ngounié',
  'Koulamoutou': 'Ogooué-Lolo',
  'Tchibanga': 'Nyanga',
  'Makokou': 'Ogooué-Ivindo',
  'Gamba': 'Ogooué-Maritime',
  'Mayumba': 'Nyanga',
};

const GABON_CITIES = Object.keys(GABON_CITY_TO_PROVINCE);

const PNPE_AGENCY_SUGGESTIONS: AgencySuggestion[] = [
  {
    id: 'pnpe-libreville-siege',
    city: 'Libreville',
    province: 'Estuaire',
    label: 'PNPE Siège Libreville',
    seedName: 'PNPE Siège Libreville',
    codePrefix: 'LBV-SIEGE',
    addressHint: 'Avenue de Cointet / zone siège PNPE',
  },
  {
    id: 'pnpe-libreville-centre',
    city: 'Libreville',
    province: 'Estuaire',
    label: 'PNPE Libreville Centre',
    seedName: 'PNPE Libreville Centre',
    codePrefix: 'LBV-CENTRE',
    addressHint: 'Centre administratif de Libreville',
  },
  {
    id: 'pnpe-akanda',
    city: 'Akanda',
    province: 'Estuaire',
    label: 'PNPE Akanda',
    seedName: 'PNPE Akanda',
    codePrefix: 'AKD',
    addressHint: 'Zone nord Akanda',
  },
  {
    id: 'pnpe-owendo',
    city: 'Owendo',
    province: 'Estuaire',
    label: 'PNPE Owendo',
    seedName: 'PNPE Owendo',
    codePrefix: 'OWD',
    addressHint: 'Zone de service Owendo',
  },
  {
    id: 'pnpe-port-gentil',
    city: 'Port-Gentil',
    province: 'Ogooué-Maritime',
    label: 'PNPE Port-Gentil',
    seedName: 'PNPE Port-Gentil',
    codePrefix: 'POG',
    addressHint: 'Secteur administratif Port-Gentil',
  },
  {
    id: 'pnpe-franceville',
    city: 'Franceville',
    province: 'Haut-Ogooué',
    label: 'PNPE Franceville',
    seedName: 'PNPE Franceville',
    codePrefix: 'FCV',
    addressHint: 'Secteur administratif Franceville',
  },
  {
    id: 'pnpe-oyem',
    city: 'Oyem',
    province: 'Woleu-Ntem',
    label: 'PNPE Oyem',
    seedName: 'PNPE Oyem',
    codePrefix: 'OYM',
    addressHint: 'Centre administratif Oyem',
  },
  {
    id: 'pnpe-tchibanga',
    city: 'Tchibanga',
    province: 'Nyanga',
    label: 'PNPE Tchibanga',
    seedName: 'PNPE Tchibanga',
    codePrefix: 'TCB',
    addressHint: 'Centre administratif Tchibanga',
  },
  {
    id: 'pnpe-mouila',
    city: 'Mouila',
    province: 'Ngounié',
    label: 'PNPE Mouila',
    seedName: 'PNPE Mouila',
    codePrefix: 'MOU',
    addressHint: 'Secteur administratif Mouila',
  },
  {
    id: 'pnpe-lambarene',
    city: 'Lambaréné',
    province: 'Moyen-Ogooué',
    label: 'PNPE Lambaréné',
    seedName: 'PNPE Lambaréné',
    codePrefix: 'LMB',
    addressHint: 'Secteur administratif Lambaréné',
  },
];

const JOB_OPTIONS: JobOption[] = [
  { label: 'Administrateur central', value: 'Administrateur central' },
  { label: 'Responsable d’agence', value: 'Responsable d’agence' },
  { label: 'Conseiller emploi', value: 'Conseiller emploi' },
  { label: 'Chargé d’accueil', value: 'Chargé d’accueil' },
  { label: 'Gestionnaire', value: 'Gestionnaire' },
  { label: 'Opérateur', value: 'Opérateur' },
  { label: 'Chargé de scan', value: 'Chargé de scan' },
  { label: 'Chargé de suivi', value: 'Chargé de suivi' },
  { label: 'Assistant administratif', value: 'Assistant administratif' },
  { label: 'Chef de service', value: 'Chef de service' },
  { label: 'Superviseur territorial', value: 'Superviseur territorial' },
  { label: 'Consultation / lecture', value: 'Consultation / lecture' },
];

function emptyAgencyForm(): AgencyFormState {
  return {
    city: 'Libreville',
    province: 'Estuaire',
    agencyNameInput: 'PNPE Siège Libreville',
    agencyTemplateLabel: 'PNPE Siège Libreville',
    code: 'LBV-SIEGE',
    address: 'Avenue de Cointet / zone siège PNPE',
    headquarters: true,
    active: true,
  };
}

function emptyUserForm(defaultAgencyId?: number | null, defaultDepartmentId?: number | null): UserFormState {
  return {
    firstName: '',
    lastName: '',
    email: '',
    phone: '+241 ',
    profilePhotoUrl: '',
    jobTitle: '',
    password: 'Admin@12345',
    roleName: '',
    agencyId: defaultAgencyId ? String(defaultAgencyId) : '',
    departmentId: defaultDepartmentId ? String(defaultDepartmentId) : '',
    createAgentProfile: true,
    agentCode: '',
    counselor: true,
    specialty: '',
    monthlyTargetInsertions: '3',
    monthlyTargetInterviews: '20',
  };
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

function slugPart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 18);
}

function cityCode(city: string): string {
  const map: Record<string, string> = {
    'Libreville': 'LBV',
    'Akanda': 'AKD',
    'Owendo': 'OWD',
    'Ntoum': 'NTM',
    'Port-Gentil': 'POG',
    'Franceville': 'FCV',
    'Moanda': 'MDA',
    'Oyem': 'OYM',
    'Bitam': 'BTM',
    'Lambaréné': 'LMB',
    'Mouila': 'MOU',
    'Koulamoutou': 'KLM',
    'Tchibanga': 'TCB',
    'Makokou': 'MKK',
    'Gamba': 'GMB',
    'Mayumba': 'MYB',
  };

  return map[city] || slugPart(city).slice(0, 3) || 'AGC';
}

function buildAgencyCode(city: string, agencyName: string): string {
  const cityPart = cityCode(city);
  const cleanedName = agencyName
    .replace(/^PNPE\s*/i, '')
    .replace(/^Agence\s*/i, '')
    .trim();

  const suffix = slugPart(cleanedName || agencyName || 'AGENCE');
  return `${cityPart}-${suffix || 'AGENCE'}`.slice(0, 30);
}

function InfoPill({
  icon,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}) {
  return (
    <View style={styles.infoPill}>
      <Ionicons name={icon} size={13} color={colors.royal} />
      <Text style={styles.infoPillText}>{label}</Text>
    </View>
  );
}

function MetricCard({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.metricCard}>
      <View style={styles.metricGlow} />
      <View style={styles.metricIcon}>
        <Ionicons name={icon} size={18} color={colors.royal} />
      </View>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function InlineSwitch({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.switchCard}>
      <View style={styles.switchCardLeft}>
        <View style={styles.switchIconWrap}>
          <Ionicons name="sparkles-outline" size={15} color={colors.royal} />
        </View>
        <Text style={styles.switchLabel}>{label}</Text>
      </View>
      <Switch value={value} onValueChange={onValueChange} />
    </View>
  );
}

function AgencySuggestionChip({
  item,
  active,
  onPress,
}: {
  item: AgencySuggestion;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      style={[styles.suggestionChip, active && styles.suggestionChipActive]}
      onPress={onPress}
    >
      <View style={styles.suggestionChipTop}>
        <MaterialCommunityIcons
          name={active ? 'office-building-marker' : 'office-building-outline'}
          size={16}
          color={active ? '#1D4ED8' : colors.royal}
        />
        <Text style={[styles.suggestionChipTitle, active && styles.suggestionChipTitleActive]}>
          {item.label}
        </Text>
      </View>
      <Text style={[styles.suggestionChipMeta, active && styles.suggestionChipMetaActive]}>
        {item.city} • {item.province}
      </Text>
      <Text style={[styles.suggestionChipCode, active && styles.suggestionChipCodeActive]}>
        {item.codePrefix}
      </Text>
    </TouchableOpacity>
  );
}

function UserListCard({ user }: { user: AdminManagedUser }) {
  return (
    <View style={styles.userCard}>
      <View style={styles.userCardTop}>
        <View style={styles.userAvatarMini}>
          <Text style={styles.userAvatarMiniText}>
            {(user.fullName || user.firstName || 'U').slice(0, 1).toUpperCase()}
          </Text>
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.userCardTitle}>
            {user.fullName || `${user.firstName} ${user.lastName}`}
          </Text>
          <Text style={styles.userCardSubtitle}>
            {user.roleLabel || user.roleName || 'Rôle non renseigné'}
          </Text>
        </View>

        <View style={styles.userStatusBadge}>
          <Text style={styles.userStatusBadgeText}>{user.status || 'ACTIVE'}</Text>
        </View>
      </View>

      <View style={styles.userMetaGrid}>
        <View style={styles.userMetaPill}>
          <Ionicons name="mail-outline" size={13} color={colors.royal} />
          <Text style={styles.userMetaText}>{user.email || '-'}</Text>
        </View>
        <View style={styles.userMetaPill}>
          <Ionicons name="business-outline" size={13} color={colors.royal} />
          <Text style={styles.userMetaText}>{user.agencyName || '-'}</Text>
        </View>
        <View style={styles.userMetaPill}>
          <Ionicons name="albums-outline" size={13} color={colors.royal} />
          <Text style={styles.userMetaText}>{user.departmentName || '-'}</Text>
        </View>
        <View style={styles.userMetaPill}>
          <Ionicons name="briefcase-outline" size={13} color={colors.royal} />
          <Text style={styles.userMetaText}>{user.jobTitle || '-'}</Text>
        </View>
        <View style={styles.userMetaPill}>
          <Ionicons name="id-card-outline" size={13} color={colors.royal} />
          <Text style={styles.userMetaText}>{user.agentCode || '-'}</Text>
        </View>
      </View>
    </View>
  );
}

function ProfessionalInput({
  label,
  value,
  onChangeText,
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <View style={styles.controlWrap}>
      <Text style={styles.controlLabel}>{label}</Text>
      <View style={styles.inputShell}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#94A3B8"
          style={styles.inputLike}
        />
      </View>
    </View>
  );
}

export default function ProfileScreen({ navigation }: any) {
  const { session } = useAuth();

  const isAdminManager =
    session?.role === 'ROLE_ADMIN_CENTRAL' ||
    session?.role === 'ROLE_SUPER_ADMIN' ||
    session?.role === 'ROLE_DG';

  const [agencyForm, setAgencyForm] = useState<AgencyFormState>(emptyAgencyForm());
  const [userForm, setUserForm] = useState<UserFormState>(
    emptyUserForm(session?.agencyId ?? null, session?.departmentId ?? null)
  );

  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [roles, setRoles] = useState<RoleReference[]>([]);
  const [agencyUsers, setAgencyUsers] = useState<AdminManagedUser[]>([]);

  const [referenceLoading, setReferenceLoading] = useState(false);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [usersLoading, setUsersLoading] = useState(false);
  const [creatingAgency, setCreatingAgency] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);

  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const selectedAgencyId = userForm.agencyId ? Number(userForm.agencyId) : null;

  const profileScopeLabel = useMemo(() => {
    if (session?.role === 'ROLE_DG') return 'Vision Direction Générale';
    if (session?.role === 'ROLE_ADMIN_CENTRAL') return 'Administration centrale';
    if (session?.role === 'ROLE_SUPER_ADMIN') return 'Supervision totale';
    if (session?.role === 'ROLE_RESPONSABLE_AGENCE') return 'Pilotage agence';
    if (session?.role === 'ROLE_CONSEILLER') return 'Portefeuille conseiller';
    return 'Espace métier';
  }, [session?.role]);

  const suggestedAgenciesForSelectedCity = useMemo(() => {
    return PNPE_AGENCY_SUGGESTIONS.filter((item) => item.city === agencyForm.city);
  }, [agencyForm.city]);

  const currentAgencyName = useMemo(() => {
    return agencyForm.agencyNameInput?.trim() || agencyForm.agencyTemplateLabel || '';
  }, [agencyForm.agencyNameInput, agencyForm.agencyTemplateLabel]);

  const currentAgencyCode = useMemo(() => {
    return buildAgencyCode(agencyForm.city, currentAgencyName);
  }, [agencyForm.city, currentAgencyName]);

  const loadAdminReferences = async () => {
    if (!isAdminManager) return;

    setReferenceLoading(true);
    try {
      const [agenciesResult, rolesResult] = await Promise.allSettled([
        fetchAdminAgencies(),
        fetchAdminRoles(),
      ]);

      if (agenciesResult.status === 'fulfilled') {
        setAgencies(Array.isArray(agenciesResult.value) ? agenciesResult.value : []);
      }

      if (rolesResult.status === 'fulfilled') {
        setRoles(Array.isArray(rolesResult.value) ? rolesResult.value : []);
      }
    } catch (error) {
      setErrorMessage(normalizeError(error));
    } finally {
      setReferenceLoading(false);
    }
  };

  const loadDepartmentsForAgency = async (agencyId: number | null) => {
    if (!agencyId || !isAdminManager) {
      setDepartments([]);
      setAgencyUsers([]);
      return;
    }

    setDepartmentsLoading(true);
    setUsersLoading(true);

    try {
      const [departmentsResult, usersResult] = await Promise.allSettled([
        fetchAgencyDepartmentsByAdmin(agencyId),
        fetchAgencyUsersByAdmin(agencyId),
      ]);

      if (departmentsResult.status === 'fulfilled') {
        const list = Array.isArray(departmentsResult.value) ? departmentsResult.value : [];
        setDepartments(
          list.map((item) => ({
            id: item.id,
            name: item.name,
            type: item.type ?? null,
            agencyId,
          }))
        );
      } else {
        setDepartments([]);
      }

      if (usersResult.status === 'fulfilled') {
        const list = Array.isArray(usersResult.value) ? usersResult.value : [];
        setAgencyUsers(
          list.map((item) => ({
            ...item,
            fullName: item.fullName || `${item.firstName || ''} ${item.lastName || ''}`.trim(),
          }))
        );
      } else {
        setAgencyUsers([]);
      }
    } finally {
      setDepartmentsLoading(false);
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    loadAdminReferences();
  }, [isAdminManager]);

  useEffect(() => {
    if (!selectedAgencyId) {
      setDepartments([]);
      setAgencyUsers([]);
      return;
    }
    loadDepartmentsForAgency(selectedAgencyId);
  }, [selectedAgencyId, isAdminManager]);

  useEffect(() => {
    if (!userForm.roleName && roles.length > 0) {
      const preferredRole =
        roles.find((item) => item.name === 'ROLE_CONSEILLER')?.name || roles[0]?.name || '';
      setUserForm((prev) => ({ ...prev, roleName: preferredRole }));
    }
  }, [roles, userForm.roleName]);

  useEffect(() => {
    const province = GABON_CITY_TO_PROVINCE[agencyForm.city] || 'Estuaire';
    setAgencyForm((prev) => ({
      ...prev,
      province,
      code: buildAgencyCode(prev.city, prev.agencyNameInput || prev.agencyTemplateLabel),
    }));
  }, [agencyForm.city]);

  useEffect(() => {
    setAgencyForm((prev) => ({
      ...prev,
      code: buildAgencyCode(prev.city, prev.agencyNameInput || prev.agencyTemplateLabel),
    }));
  }, [agencyForm.agencyNameInput, agencyForm.agencyTemplateLabel]);

  const clearFeedback = () => {
    setSuccessMessage('');
    setErrorMessage('');
  };

  const applyAgencySuggestion = (item: AgencySuggestion) => {
    setAgencyForm((prev) => ({
      ...prev,
      city: item.city,
      province: item.province,
      agencyTemplateLabel: item.label,
      agencyNameInput: item.seedName,
      code: buildAgencyCode(item.city, item.seedName),
      address: prev.address?.trim() ? prev.address : item.addressHint,
      headquarters: item.label.toLowerCase().includes('siège'),
    }));
  };

  const submitAgencyCreation = async () => {
    clearFeedback();

    if (!agencyForm.city.trim()) {
      setErrorMessage('La ville est obligatoire.');
      return;
    }

    if (!currentAgencyName.trim()) {
      setErrorMessage("Le nom de l’agence est obligatoire.");
      return;
    }

    if (!currentAgencyCode.trim()) {
      setErrorMessage("Le code de l’agence n’a pas pu être généré.");
      return;
    }

    setCreatingAgency(true);

    try {
      await createAgency({
        code: currentAgencyCode.trim(),
        name: currentAgencyName.trim(),
        city: agencyForm.city.trim(),
        province: agencyForm.province.trim() || undefined,
        address: agencyForm.address.trim() || undefined,
        headquarters: agencyForm.headquarters,
        active: agencyForm.active,
      });

      setSuccessMessage("L’agence a été créée avec succès.");
      setAgencyForm(emptyAgencyForm());
      await loadAdminReferences();
    } catch (error) {
      setErrorMessage(normalizeError(error));
    } finally {
      setCreatingAgency(false);
    }
  };

  const submitUserCreation = async () => {
    clearFeedback();

    if (!userForm.firstName.trim()) {
      setErrorMessage('Le prénom est obligatoire.');
      return;
    }

    if (!userForm.lastName.trim()) {
      setErrorMessage('Le nom est obligatoire.');
      return;
    }

    if (!userForm.email.trim()) {
      setErrorMessage("L’email est obligatoire.");
      return;
    }

    if (!userForm.password.trim()) {
      setErrorMessage('Le mot de passe initial est obligatoire.');
      return;
    }

    if (!userForm.roleName) {
      setErrorMessage('Le rôle est obligatoire.');
      return;
    }

    if (!userForm.agencyId) {
      setErrorMessage("L’agence est obligatoire pour créer l’utilisateur.");
      return;
    }

    if (!userForm.jobTitle) {
      setErrorMessage('La fonction est obligatoire.');
      return;
    }

    if (userForm.createAgentProfile && !userForm.agentCode.trim()) {
      setErrorMessage('Le code agent est obligatoire si le profil agent est activé.');
      return;
    }

    setCreatingUser(true);

    try {
      const agencyId = Number(userForm.agencyId);

      await createUserByAdmin(agencyId, {
        firstName: userForm.firstName.trim(),
        lastName: userForm.lastName.trim(),
        email: userForm.email.trim().toLowerCase(),
        phone: userForm.phone.trim() || undefined,
        profilePhotoUrl: userForm.profilePhotoUrl.trim() || undefined,
        jobTitle: userForm.jobTitle.trim() || undefined,
        password: userForm.password,
        roleName: userForm.roleName,
        departmentId: userForm.departmentId ? Number(userForm.departmentId) : undefined,
        createAgentProfile: userForm.createAgentProfile,
        agentCode: userForm.agentCode.trim() || undefined,
        counselor: userForm.counselor,
        specialty: userForm.specialty.trim() || undefined,
        monthlyTargetInsertions: userForm.monthlyTargetInsertions
          ? Number(userForm.monthlyTargetInsertions)
          : undefined,
        monthlyTargetInterviews: userForm.monthlyTargetInterviews
          ? Number(userForm.monthlyTargetInterviews)
          : undefined,
      });

      setSuccessMessage("L’utilisateur a été créé avec succès.");
      setUserForm(emptyUserForm(session?.agencyId ?? null, session?.departmentId ?? null));
      await loadDepartmentsForAgency(agencyId);
    } catch (error) {
      setErrorMessage(normalizeError(error));
    } finally {
      setCreatingUser(false);
    }
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Profil"
        subtitle="Pilotage institutionnel, gouvernance d’agence et création de comptes."
        rightLabel="Menu"
        onRightPress={() => navigation.openDrawer()}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={referenceLoading}
            onRefresh={loadAdminReferences}
            tintColor={colors.royal}
          />
        }
      >
        <View style={styles.hero}>
          <View style={styles.heroGradientOverlay} />
          <View style={styles.heroTop}>
            <View style={styles.avatarWrap}>
              <Text style={styles.avatarText}>
                {session?.fullName?.slice(0, 1)?.toUpperCase() || 'U'}
              </Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>PNPE • PROFIL EXÉCUTIF</Text>
              <Text style={styles.heroTitle}>{session?.fullName || 'Utilisateur connecté'}</Text>
              <Text style={styles.heroSubtitle}>{roleTitle(session?.role)}</Text>

              <View style={styles.heroPills}>
                <InfoPill icon="shield-checkmark-outline" label={profileScopeLabel} />
                <InfoPill icon="business-outline" label={session?.agencyName || 'Agence non renseignée'} />
                <InfoPill icon="albums-outline" label={session?.departmentName || 'Département non renseigné'} />
              </View>
            </View>
          </View>

          <View style={styles.metricsWrap}>
            <MetricCard
              icon="mail-outline"
              label="Email institutionnel"
              value={session?.email || '-'}
            />
            <MetricCard
              icon="person-outline"
              label="Rôle technique"
              value={session?.role || '-'}
            />
            <MetricCard
              icon="key-outline"
              label="Type session"
              value={session?.tokenType || 'Bearer'}
            />
            <MetricCard
              icon="id-card-outline"
              label="Utilisateur ID"
              value={session?.userId ? String(session.userId) : '-'}
            />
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
          title="Synthèse professionnelle"
          subtitle="Vue premium du profil connecté, de ses habilitations et de son ancrage organisationnel."
        >
          <View style={styles.summaryGrid}>
            <View style={[styles.summaryCard, styles.summaryCardPrimary]}>
              <View style={styles.summaryCardGlow} />
              <Text style={styles.summaryMainName}>{session?.fullName || 'Utilisateur'}</Text>
              <Text style={styles.summaryMainRole}>{roleTitle(session?.role)}</Text>
              <Text style={styles.summaryMainText}>Email : {session?.email || '-'}</Text>
              <Text style={styles.summaryMainText}>Agence : {session?.agencyName || 'Non renseignée'}</Text>
              <Text style={styles.summaryMainText}>Département : {session?.departmentName || 'Non renseigné'}</Text>
            </View>

            <View style={styles.summarySideGrid}>
              <View style={styles.summaryMiniCard}>
                <Text style={styles.summaryMiniLabel}>Rôle technique</Text>
                <Text style={styles.summaryMiniValue}>{session?.role || '-'}</Text>
              </View>
              <View style={styles.summaryMiniCard}>
                <Text style={styles.summaryMiniLabel}>Portée</Text>
                <Text style={styles.summaryMiniValue}>{profileScopeLabel}</Text>
              </View>
              <View style={styles.summaryMiniCard}>
                <Text style={styles.summaryMiniLabel}>Agence</Text>
                <Text style={styles.summaryMiniValue}>{session?.agencyName || '-'}</Text>
              </View>
              <View style={styles.summaryMiniCard}>
                <Text style={styles.summaryMiniLabel}>Département</Text>
                <Text style={styles.summaryMiniValue}>{session?.departmentName || '-'}</Text>
              </View>
            </View>
          </View>
        </SectionCard>

        {isAdminManager ? (
          <>
            <SectionCard
              title="Création d’agence"
              subtitle="Ville d’abord, suggestions intelligentes, nom éditable, code automatique et rendu institutionnel renforcé."
            >
              <View style={styles.panel}>
                <View style={styles.grid3}>
                  <View style={styles.col}>
                    <Text style={styles.controlLabel}>Ville *</Text>
                    <View style={styles.pickerShell}>
                      <Picker
                        selectedValue={agencyForm.city}
                        onValueChange={(value) => {
                          const city = String(value);
                          setAgencyForm((prev) => ({
                            ...prev,
                            city,
                            province: GABON_CITY_TO_PROVINCE[city] || prev.province,
                          }));
                        }}
                      >
                        {GABON_CITIES.map((item) => (
                          <Picker.Item key={item} label={item} value={item} />
                        ))}
                      </Picker>
                    </View>
                  </View>

                  <View style={styles.col}>
                    <Text style={styles.controlLabel}>Province</Text>
                    <View style={styles.readOnlyShell}>
                      <Text style={styles.readOnlyText}>{agencyForm.province || '-'}</Text>
                    </View>
                  </View>

                  <View style={styles.col}>
                    <Text style={styles.controlLabel}>Code agence généré</Text>
                    <View style={styles.readOnlyShellStrong}>
                      <Text style={styles.readOnlyTextStrong}>{currentAgencyCode || '-'}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.subPanel}>
                  <View style={styles.subPanelHeader}>
                    <MaterialCommunityIcons name="lightbulb-on-outline" size={18} color={colors.royal} />
                    <Text style={styles.subPanelTitle}>Suggestions d’agences PNPE</Text>
                  </View>

                  <View style={styles.suggestionWrap}>
                    {suggestedAgenciesForSelectedCity.length > 0 ? (
                      suggestedAgenciesForSelectedCity.map((item) => (
                        <AgencySuggestionChip
                          key={item.id}
                          item={item}
                          active={agencyForm.agencyTemplateLabel === item.label}
                          onPress={() => applyAgencySuggestion(item)}
                        />
                      ))
                    ) : (
                      <View style={styles.emptySuggestionBox}>
                        <Text style={styles.emptySuggestionText}>
                          Aucune suggestion préchargée pour cette ville. Vous pouvez saisir librement le nom.
                        </Text>
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.grid2}>
                  <View style={styles.col}>
                    <Text style={styles.controlLabel}>Suggestion sélectionnable</Text>
                    <View style={styles.pickerShell}>
                      <Picker
                        selectedValue={agencyForm.agencyTemplateLabel}
                        onValueChange={(value) => {
                          const label = String(value);
                          const suggestion = PNPE_AGENCY_SUGGESTIONS.find((item) => item.label === label);
                          if (suggestion) {
                            applyAgencySuggestion(suggestion);
                          } else {
                            setAgencyForm((prev) => ({ ...prev, agencyTemplateLabel: label }));
                          }
                        }}
                      >
                        <Picker.Item label="Choisir une suggestion" value="" />
                        {PNPE_AGENCY_SUGGESTIONS.filter((item) => item.city === agencyForm.city).map((item) => (
                          <Picker.Item key={item.id} label={item.label} value={item.label} />
                        ))}
                      </Picker>
                    </View>
                  </View>

                  <View style={styles.col}>
                    <ProfessionalInput
                      label="Nom d’agence final *"
                      value={agencyForm.agencyNameInput}
                      onChangeText={(text) =>
                        setAgencyForm((prev) => ({
                          ...prev,
                          agencyNameInput: text,
                        }))
                      }
                      placeholder="Ex : PNPE Libreville Centre"
                    />
                  </View>
                </View>

                <View style={styles.grid2}>
                  <View style={styles.col}>
                    <FormField
                      label="Adresse"
                      value={agencyForm.address}
                      onChangeText={(text) => setAgencyForm((prev) => ({ ...prev, address: text }))}
                      placeholder="Adresse administrative"
                    />
                  </View>

                  <View style={styles.col}>
                    <View style={styles.previewCard}>
                      <View style={styles.previewGlow} />
                      <Text style={styles.previewEyebrow}>Aperçu institutionnel</Text>
                      <Text style={styles.previewTitle}>{currentAgencyName || '-'}</Text>
                      <Text style={styles.previewMeta}>
                        {agencyForm.city} • {agencyForm.province}
                      </Text>
                      <Text style={styles.previewCode}>{currentAgencyCode}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.grid2}>
                  <InlineSwitch
                    label="Agence siège"
                    value={agencyForm.headquarters}
                    onValueChange={(value) => setAgencyForm((prev) => ({ ...prev, headquarters: value }))}
                  />
                  <InlineSwitch
                    label="Agence active"
                    value={agencyForm.active}
                    onValueChange={(value) => setAgencyForm((prev) => ({ ...prev, active: value }))}
                  />
                </View>

                <View style={styles.actionRow}>
                  <PrimaryButton
                    label="Enregistrer l’agence"
                    onPress={submitAgencyCreation}
                    loading={creatingAgency}
                  />
                  <PrimaryButton
                    label="Réinitialiser"
                    variant="outline"
                    onPress={() => setAgencyForm(emptyAgencyForm())}
                  />
                </View>
              </View>
            </SectionCard>

            <SectionCard
              title="Création d’utilisateur"
              subtitle="Compte administré depuis le profil avec sélection rapide des paramètres clés et meilleure cohérence métier."
            >
              <View style={styles.panel}>
                <View style={styles.grid3}>
                  <View style={styles.col}>
                    <FormField
                      label="Prénom *"
                      value={userForm.firstName}
                      onChangeText={(text) => setUserForm((prev) => ({ ...prev, firstName: text }))}
                    />
                  </View>

                  <View style={styles.col}>
                    <FormField
                      label="Nom *"
                      value={userForm.lastName}
                      onChangeText={(text) => setUserForm((prev) => ({ ...prev, lastName: text }))}
                    />
                  </View>

                  <View style={styles.col}>
                    <FormField
                      label="Email *"
                      value={userForm.email}
                      onChangeText={(text) => setUserForm((prev) => ({ ...prev, email: text }))}
                      placeholder="prenom.nom@pnpe.ga"
                    />
                  </View>
                </View>

                <View style={styles.grid3}>
                  <View style={styles.col}>
                    <FormField
                      label="Téléphone"
                      value={userForm.phone}
                      onChangeText={(text) => setUserForm((prev) => ({ ...prev, phone: text }))}
                      placeholder="+241 ..."
                    />
                  </View>

                  <View style={styles.col}>
                    <Text style={styles.controlLabel}>Fonction / poste *</Text>
                    <View style={styles.pickerShell}>
                      <Picker
                        selectedValue={userForm.jobTitle}
                        onValueChange={(value) => setUserForm((prev) => ({ ...prev, jobTitle: String(value) }))}
                      >
                        <Picker.Item label="Sélectionner une fonction" value="" />
                        {JOB_OPTIONS.map((item) => (
                          <Picker.Item key={item.value} label={item.label} value={item.value} />
                        ))}
                      </Picker>
                    </View>
                  </View>

                  <View style={styles.col}>
                    <FormField
                      label="Mot de passe initial *"
                      value={userForm.password}
                      onChangeText={(text) => setUserForm((prev) => ({ ...prev, password: text }))}
                      placeholder="Mot de passe provisoire"
                      secureTextEntry
                    />
                  </View>
                </View>

                <View style={styles.grid3}>
                  <View style={styles.col}>
                    <Text style={styles.controlLabel}>Agence *</Text>
                    <View style={styles.pickerShell}>
                      <Picker
                        selectedValue={userForm.agencyId}
                        onValueChange={(value) =>
                          setUserForm((prev) => ({
                            ...prev,
                            agencyId: String(value),
                            departmentId: '',
                          }))
                        }
                      >
                        <Picker.Item label="Sélectionner" value="" />
                        {agencies.map((item) => (
                          <Picker.Item
                            key={item.id}
                            label={`${item.name}${item.code ? ` • ${item.code}` : ''}`}
                            value={String(item.id)}
                          />
                        ))}
                      </Picker>
                    </View>
                  </View>

                  <View style={styles.col}>
                    <Text style={styles.controlLabel}>Rôle *</Text>
                    <View style={styles.pickerShell}>
                      <Picker
                        selectedValue={userForm.roleName}
                        onValueChange={(value) => setUserForm((prev) => ({ ...prev, roleName: String(value) }))}
                      >
                        <Picker.Item label="Sélectionner" value="" />
                        {roles.map((item) => (
                          <Picker.Item key={item.id} label={item.label} value={item.name} />
                        ))}
                      </Picker>
                    </View>
                  </View>

                  <View style={styles.col}>
                    <Text style={styles.controlLabel}>Département</Text>
                    <View style={styles.pickerShell}>
                      <Picker
                        selectedValue={userForm.departmentId}
                        onValueChange={(value) => setUserForm((prev) => ({ ...prev, departmentId: String(value) }))}
                      >
                        <Picker.Item label={departmentsLoading ? 'Chargement...' : 'Sélectionner'} value="" />
                        {departments.map((item) => (
                          <Picker.Item key={item.id} label={item.name} value={String(item.id)} />
                        ))}
                      </Picker>
                    </View>
                  </View>
                </View>

                <View style={styles.grid2}>
                  <View style={styles.col}>
                    <FormField
                      label="Photo de profil (URL)"
                      value={userForm.profilePhotoUrl}
                      onChangeText={(text) => setUserForm((prev) => ({ ...prev, profilePhotoUrl: text }))}
                      placeholder="https://..."
                    />
                  </View>

                  <View style={styles.col}>
                    <FormField
                      label="Spécialité"
                      value={userForm.specialty}
                      onChangeText={(text) => setUserForm((prev) => ({ ...prev, specialty: text }))}
                      placeholder="Ex : Insertion professionnelle"
                    />
                  </View>
                </View>

                <View style={styles.grid2}>
                  <InlineSwitch
                    label="Créer aussi un profil agent"
                    value={userForm.createAgentProfile}
                    onValueChange={(value) => setUserForm((prev) => ({ ...prev, createAgentProfile: value }))}
                  />

                  <InlineSwitch
                    label="Profil conseiller"
                    value={userForm.counselor}
                    onValueChange={(value) => setUserForm((prev) => ({ ...prev, counselor: value }))}
                  />
                </View>

                {userForm.createAgentProfile ? (
                  <View style={styles.grid3}>
                    <View style={styles.col}>
                      <FormField
                        label="Code agent *"
                        value={userForm.agentCode}
                        onChangeText={(text) => setUserForm((prev) => ({ ...prev, agentCode: text }))}
                        placeholder="Ex : CNS-0002"
                      />
                    </View>

                    <View style={styles.col}>
                      <FormField
                        label="Objectif insertions / mois"
                        value={userForm.monthlyTargetInsertions}
                        onChangeText={(text) => setUserForm((prev) => ({ ...prev, monthlyTargetInsertions: text }))}
                        keyboardType="numeric"
                      />
                    </View>

                    <View style={styles.col}>
                      <FormField
                        label="Objectif entretiens / mois"
                        value={userForm.monthlyTargetInterviews}
                        onChangeText={(text) => setUserForm((prev) => ({ ...prev, monthlyTargetInterviews: text }))}
                        keyboardType="numeric"
                      />
                    </View>
                  </View>
                ) : null}

                <View style={styles.actionRow}>
                  <PrimaryButton
                    label="Créer l’utilisateur"
                    onPress={submitUserCreation}
                    loading={creatingUser}
                  />
                  <PrimaryButton
                    label="Réinitialiser"
                    variant="outline"
                    onPress={() =>
                      setUserForm(emptyUserForm(session?.agencyId ?? null, session?.departmentId ?? null))
                    }
                  />
                </View>
              </View>
            </SectionCard>

            <SectionCard
              title="Utilisateurs de l’agence sélectionnée"
              subtitle="Lecture visuelle immédiate des comptes déjà créés."
            >
              {usersLoading ? (
                <View style={styles.loadingBox}>
                  <ActivityIndicator color={colors.royal} />
                  <Text style={styles.loadingText}>Chargement des utilisateurs…</Text>
                </View>
              ) : agencyUsers.length === 0 ? (
                <View style={styles.emptyStateCard}>
                  <MaterialCommunityIcons name="account-search-outline" size={20} color={colors.royal} />
                  <Text style={styles.emptyStateTitle}>Aucun utilisateur visible</Text>
                  <Text style={styles.emptyStateText}>
                    Sélectionne une agence puis crée les premiers comptes pour voir le portefeuille administratif ici.
                  </Text>
                </View>
              ) : (
                <View style={styles.userList}>
                  {agencyUsers.map((user) => (
                    <UserListCard key={user.id} user={user} />
                  ))}
                </View>
              )}
            </SectionCard>
          </>
        ) : (
          <SectionCard
            title="Espace d’administration"
            subtitle="Réservé aux profils DG, administration centrale et supervision."
          >
            <View style={styles.emptyStateCard}>
              <MaterialCommunityIcons name="shield-lock-outline" size={20} color={colors.royal} />
              <Text style={styles.emptyStateTitle}>Accès limité</Text>
              <Text style={styles.emptyStateText}>
                La création d’agences et d’utilisateurs est réservée à la DG, à l’administration centrale et à la supervision.
              </Text>
            </View>
          </SectionCard>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },

  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 38,
  },

  hero: {
    borderRadius: 32,
    padding: 20,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    overflow: 'hidden',
    ...shadows.card,
  },

  heroGradientOverlay: {
    position: 'absolute',
    top: -10,
    right: -20,
    width: 180,
    height: 180,
    borderRadius: 999,
    backgroundColor: 'rgba(59,130,246,0.10)',
  },

  heroTop: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
  },

  avatarWrap: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#60A5FA',
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },

  avatarText: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
  },

  heroEyebrow: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    marginBottom: 6,
  },

  heroTitle: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
    marginBottom: 4,
  },

  heroSubtitle: {
    color: '#CBD5E1',
    fontSize: 14,
    fontWeight: '700',
  },

  heroPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },

  infoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },

  infoPillText: {
    color: '#E2E8F0',
    fontWeight: '800',
    fontSize: 11,
  },

  metricsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 18,
  },

  metricCard: {
    minWidth: '31%',
    flexGrow: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    overflow: 'hidden',
  },

  metricGlow: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 60,
    height: 60,
    borderRadius: 999,
    backgroundColor: 'rgba(96,165,250,0.10)',
  },

  metricIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },

  metricLabel: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 6,
  },

  metricValue: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },

  feedbackSuccess: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    backgroundColor: '#ECFDF5',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    ...shadows.card,
  },

  feedbackSuccessText: {
    color: '#065F46',
    flex: 1,
    lineHeight: 20,
    fontWeight: '700',
  },

  feedbackError: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    ...shadows.card,
  },

  feedbackErrorText: {
    color: '#991B1B',
    flex: 1,
    lineHeight: 20,
    fontWeight: '700',
  },

  summaryGrid: {
    gap: 14,
  },

  summaryCard: {
    borderRadius: 24,
    overflow: 'hidden',
  },

  summaryCardPrimary: {
    backgroundColor: '#0B1730',
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E3A5F',
  },

  summaryCardGlow: {
    position: 'absolute',
    top: -10,
    left: -10,
    width: 120,
    height: 120,
    borderRadius: 999,
    backgroundColor: 'rgba(59,130,246,0.10)',
  },

  summaryMainName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 4,
  },

  summaryMainRole: {
    color: '#93C5FD',
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 12,
  },

  summaryMainText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 21,
  },

  summarySideGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },

  summaryMiniCard: {
    minWidth: '47%',
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DCE6F2',
    ...shadows.card,
  },

  summaryMiniLabel: {
    color: colors.muted,
    fontWeight: '700',
    fontSize: 12,
    marginBottom: 6,
  },

  summaryMiniValue: {
    color: colors.text,
    fontWeight: '900',
    fontSize: 15,
    lineHeight: 21,
  },

  panel: {
    gap: 14,
  },

  subPanel: {
    backgroundColor: '#F8FAFF',
    borderRadius: 22,
    padding: 14,
    borderWidth: 1,
    borderColor: '#DCE6F2',
  },

  subPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },

  subPanelTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '900',
  },

  grid2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },

  grid3: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },

  col: {
    flexGrow: 1,
    minWidth: 220,
  },

  controlWrap: {
    gap: 8,
  },

  controlLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 8,
  },

  pickerShell: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#F8FAFF',
    overflow: 'hidden',
    ...shadows.card,
  },

  inputShell: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#F8FAFF',
    overflow: 'hidden',
    ...shadows.card,
  },

  inputLike: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: colors.text,
    fontWeight: '700',
  },

  readOnlyShell: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE6F2',
    backgroundColor: '#F8FAFF',
    paddingHorizontal: 14,
    paddingVertical: 15,
    ...shadows.card,
  },

  readOnlyShellStrong: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 14,
    paddingVertical: 15,
    ...shadows.card,
  },

  readOnlyText: {
    color: colors.text,
    fontWeight: '800',
  },

  readOnlyTextStrong: {
    color: '#312E81',
    fontWeight: '900',
    letterSpacing: 0.4,
  },

  suggestionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },

  suggestionChip: {
    minWidth: 180,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#DCE6F2',
    ...shadows.card,
  },

  suggestionChipActive: {
    backgroundColor: '#EEF4FF',
    borderColor: '#9DBCF9',
    shadowColor: '#60A5FA',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },

  suggestionChipTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },

  suggestionChipTitle: {
    color: colors.text,
    fontWeight: '900',
    fontSize: 13,
    flex: 1,
  },

  suggestionChipTitleActive: {
    color: '#1D4ED8',
  },

  suggestionChipMeta: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 5,
  },

  suggestionChipMetaActive: {
    color: '#365FC9',
  },

  suggestionChipCode: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '900',
  },

  suggestionChipCodeActive: {
    color: '#1D4ED8',
  },

  emptySuggestionBox: {
    width: '100%',
    borderRadius: 18,
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE6F2',
  },

  emptySuggestionText: {
    color: colors.muted,
    fontWeight: '700',
    lineHeight: 19,
  },

  previewCard: {
    borderRadius: 24,
    padding: 16,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#1E293B',
    minHeight: 118,
    justifyContent: 'center',
    overflow: 'hidden',
    ...shadows.card,
  },

  previewGlow: {
    position: 'absolute',
    bottom: -20,
    right: -20,
    width: 120,
    height: 120,
    borderRadius: 999,
    backgroundColor: 'rgba(59,130,246,0.10)',
  },

  previewEyebrow: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginBottom: 8,
  },

  previewTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 4,
  },

  previewMeta: {
    color: '#CBD5E1',
    fontWeight: '700',
    marginBottom: 8,
  },

  previewCode: {
    color: '#F8FAFC',
    fontWeight: '900',
    fontSize: 13,
  },

  switchCard: {
    flex: 1,
    minWidth: 220,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#DCE6F2',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    ...shadows.card,
  },

  switchCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 12,
  },

  switchIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#E8F0FF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  switchLabel: {
    color: colors.text,
    fontWeight: '800',
    fontSize: 13,
    flex: 1,
  },

  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 4,
  },

  loadingBox: {
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },

  loadingText: {
    color: colors.muted,
    fontWeight: '700',
  },

  emptyStateCard: {
    borderRadius: 20,
    padding: 16,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#DCE6F2',
    alignItems: 'center',
    ...shadows.card,
  },

  emptyStateTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '900',
    marginTop: 10,
    marginBottom: 6,
  },

  emptyStateText: {
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
    fontWeight: '700',
  },

  userList: {
    gap: 12,
  },

  userCard: {
    borderRadius: 20,
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE6F2',
    ...shadows.card,
  },

  userCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },

  userAvatarMini: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: '#E8F0FF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  userAvatarMiniText: {
    color: colors.royal,
    fontSize: 18,
    fontWeight: '900',
  },

  userCardTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '900',
  },

  userCardSubtitle: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
  },

  userStatusBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },

  userStatusBadgeText: {
    color: '#3730A3',
    fontSize: 11,
    fontWeight: '900',
  },

  userMetaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  userMetaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#F8FAFF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE6F2',
  },

  userMetaText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
});