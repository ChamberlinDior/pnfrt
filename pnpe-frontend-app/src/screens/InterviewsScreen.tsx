import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Ionicons,
  MaterialCommunityIcons,
} from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';

import AppHeader from '@/components/AppHeader';
import FormField from '@/components/FormField';
import ListEmpty from '@/components/ListEmpty';
import PrimaryButton from '@/components/PrimaryButton';
import SectionCard from '@/components/SectionCard';

import {
  createInterview,
  fetchInterviews,
  getContractTypeLabel,
  getInterviewStatusMeta,
  sortInterviewsForOperationalView,
  updateInterviewStatus,
} from '@/api/interviews';
import { fetchJobSeekers } from '@/api/jobSeekers';
import { fetchCompanies } from '@/api/companies';

import { colors, shadows } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

import {
  CompanyResponse,
  InterviewResponse,
  JobSeekerResponse,
} from '@/types';

type CreateInterviewForm = {
  jobSeekerId: string;
  companyId: string;
  jobTitle: string;
  customJobTitle: string;
  interviewDateOnly: string;
  interviewTimeOnly: string;
  location: string;
  mode: string;
};

type UpdateInterviewForm = {
  status: string;
  feedback: string;
  applicantFeedback: string;
  companyFeedback: string;
  noShowReason: string;
  followUpDecision: string;
  followUpDateOnly: string;
  followUpTimeOnly: string;
  proposedContractType: string;
  hiredDateOnly: string;
  hiredTimeOnly: string;
};

type CardViewerState = {
  visible: boolean;
  jobSeeker: JobSeekerResponse | null;
};

const INTERVIEW_STATUS_OPTIONS = [
  { value: 'SCHEDULED', label: 'Planifié' },
  { value: 'CONFIRMED', label: 'Confirmé' },
  { value: 'COMPLETED', label: 'Terminé' },
  { value: 'NO_SHOW', label: 'Absent' },
  { value: 'POSTPONED', label: 'Reporté' },
  { value: 'CANCELLED', label: 'Annulé' },
  { value: 'REJECTED_BY_COMPANY', label: 'Refusé entreprise' },
  { value: 'HIRED', label: 'Recruté' },
  { value: 'CLOSED_NO_FOLLOW_UP', label: 'Clôturé sans suite' },
];

const INTERVIEW_MODE_OPTIONS = [
  { value: 'Présentiel', label: 'Présentiel' },
  { value: 'Téléphone', label: 'Téléphone' },
  { value: 'Visioconférence', label: 'Visioconférence' },
  { value: 'Hybride', label: 'Hybride' },
];

const CONTRACT_TYPE_OPTIONS = [
  { value: 'CDI', label: 'CDI' },
  { value: 'CDD', label: 'CDD' },
  { value: 'STAGE', label: 'Stage' },
  { value: 'INTERIM', label: 'Intérim' },
  { value: 'FREELANCE', label: 'Freelance' },
  { value: 'AUTRE', label: 'Autre' },
];

const CITY_OPTIONS = [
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

const JOB_TITLE_OPTIONS = [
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
const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTE_OPTIONS = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

function normalizeError(error: any): string {
  if (!error) return 'Une erreur inconnue est survenue.';
  if (typeof error === 'string') return error;
  if (error?.message) return error.message;
  if (typeof error?.response?.data === 'string') return error.response.data;
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.response?.data?.error) return error.response.data.error;
  return 'Impossible de terminer l’opération.';
}

function buildIsoFromDateTime(dateOnly: string, timeOnly: string) {
  if (!dateOnly || !timeOnly) return '';
  return `${dateOnly}T${timeOnly}:00`;
}

function splitIsoDateTime(value?: string | null) {
  if (!value || !value.includes('T')) {
    return { dateOnly: '', timeOnly: '' };
  }
  const [datePart, timePart] = value.split('T');
  return {
    dateOnly: datePart || '',
    timeOnly: (timePart || '').slice(0, 5),
  };
}

function emptyCreateForm(): CreateInterviewForm {
  return {
    jobSeekerId: '',
    companyId: '',
    jobTitle: 'Assistant administratif',
    customJobTitle: '',
    interviewDateOnly: '',
    interviewTimeOnly: '09:00',
    location: 'Libreville',
    mode: 'Présentiel',
  };
}

function emptyUpdateForm(status?: string | null): UpdateInterviewForm {
  return {
    status: status || 'CONFIRMED',
    feedback: '',
    applicantFeedback: '',
    companyFeedback: '',
    noShowReason: '',
    followUpDecision: '',
    followUpDateOnly: '',
    followUpTimeOnly: '09:00',
    proposedContractType: '',
    hiredDateOnly: '',
    hiredTimeOnly: '08:00',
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

function safeDateTime(value?: string | null) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString('fr-FR');
}

function normalizeArray<T>(value: any): T[] {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.data)) return value.data;
  if (Array.isArray(value?.content)) return value.content;
  return [];
}

function getFullName(js?: JobSeekerResponse | null) {
  if (!js) return '';
  return `${js.firstName || ''} ${js.lastName || ''}`.trim().toLowerCase();
}

function CompactMeta({
  icon,
  text,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
}) {
  return (
    <View style={styles.compactMeta}>
      <Ionicons name={icon} size={13} color={colors.royal} />
      <Text style={styles.compactMetaText}>{text}</Text>
    </View>
  );
}

export default function InterviewsScreen({ navigation }: any) {
  const { session } = useAuth();
  const printRef = useRef<Window | null>(null);

  const isAdminView =
    session?.role === 'ROLE_ADMIN_CENTRAL' ||
    session?.role === 'ROLE_SUPER_ADMIN' ||
    session?.role === 'ROLE_DG' ||
    session?.role === 'ROLE_RESPONSABLE_AGENCE';

  const [items, setItems] = useState<InterviewResponse[]>([]);
  const [jobSeekers, setJobSeekers] = useState<JobSeekerResponse[]>([]);
  const [companies, setCompanies] = useState<CompanyResponse[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [updating, setUpdating] = useState(false);

  const [selected, setSelected] = useState<InterviewResponse | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [cardViewer, setCardViewer] = useState<CardViewerState>({ visible: false, jobSeeker: null });

  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [companyFilter, setCompanyFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState('ALL');

  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [createForm, setCreateForm] = useState<CreateInterviewForm>(emptyCreateForm());
  const [updateForm, setUpdateForm] = useState<UpdateInterviewForm>(emptyUpdateForm());

  const clearFeedback = () => {
    setSuccessMessage('');
    setErrorMessage('');
  };

  const loadAll = useCallback(async () => {
    clearFeedback();
    setLoading(true);

    try {
      const [interviewsResult, jobSeekersResult, companiesResult] = await Promise.allSettled([
        fetchInterviews(),
        fetchJobSeekers(),
        fetchCompanies(),
      ]);

      setItems(
        interviewsResult.status === 'fulfilled'
          ? normalizeArray<InterviewResponse>(interviewsResult.value)
          : []
      );

      setJobSeekers(
        jobSeekersResult.status === 'fulfilled'
          ? normalizeArray<JobSeekerResponse>(jobSeekersResult.value)
          : []
      );

      setCompanies(
        companiesResult.status === 'fulfilled'
          ? normalizeArray<CompanyResponse>(companiesResult.value)
          : []
      );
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
    const scheduled = items.filter((item) => (item.status || '').toUpperCase() === 'SCHEDULED').length;
    const confirmed = items.filter((item) => (item.status || '').toUpperCase() === 'CONFIRMED').length;
    const completed = items.filter((item) => (item.status || '').toUpperCase() === 'COMPLETED').length;
    const noShow = items.filter((item) => (item.status || '').toUpperCase() === 'NO_SHOW').length;
    const hired = items.filter((item) => (item.status || '').toUpperCase() === 'HIRED').length;
    const cancelled = items.filter((item) => (item.status || '').toUpperCase() === 'CANCELLED').length;

    return { total, scheduled, confirmed, completed, noShow, hired, cancelled };
  }, [items]);

  const companyNames = useMemo(() => {
    const bag = new Set<string>();
    companies.forEach((item) => item.name?.trim() && bag.add(item.name.trim()));
    items.forEach((item) => item.companyName?.trim() && bag.add(item.companyName.trim()));
    return Array.from(bag).sort((a, b) => a.localeCompare(b));
  }, [companies, items]);

  const findJobSeekerByInterview = useCallback(
    (item?: InterviewResponse | null) => {
      if (!item?.jobSeekerName) return null;
      const target = item.jobSeekerName.trim().toLowerCase();

      const direct = jobSeekers.find((js) => getFullName(js) === target);
      if (direct) return direct;

      return (
        jobSeekers.find((js) => {
          const full = getFullName(js);
          return full.includes(target) || target.includes(full);
        }) || null
      );
    },
    [jobSeekers]
  );

  const filteredItems = useMemo(() => {
    const searchValue = keyword.trim().toLowerCase();

    return items.filter((item) => {
      const matchesKeyword =
        !searchValue ||
        (item.jobSeekerName || '').toLowerCase().includes(searchValue) ||
        (item.companyName || '').toLowerCase().includes(searchValue) ||
        (item.agentName || '').toLowerCase().includes(searchValue) ||
        (item.jobTitle || '').toLowerCase().includes(searchValue) ||
        (item.location || '').toLowerCase().includes(searchValue) ||
        (item.mode || '').toLowerCase().includes(searchValue) ||
        ((item as any).feedback || '').toLowerCase().includes(searchValue) ||
        ((item as any).companyFeedback || '').toLowerCase().includes(searchValue) ||
        ((item as any).applicantFeedback || '').toLowerCase().includes(searchValue) ||
        (item.followUpDecision || '').toLowerCase().includes(searchValue);

      const matchesStatus =
        statusFilter === 'ALL' || (item.status || '').toUpperCase() === statusFilter;

      const matchesCompany =
        companyFilter === 'ALL' ||
        (item.companyName || '').trim().toLowerCase() === companyFilter.trim().toLowerCase();

      const matchesMode =
        modeFilter === 'ALL' ||
        (item.mode || '').trim().toLowerCase() === modeFilter.trim().toLowerCase();

      return matchesKeyword && matchesStatus && matchesCompany && matchesMode;
    });
  }, [items, keyword, statusFilter, companyFilter, modeFilter]);

  const orderedItems = useMemo(
    () => sortInterviewsForOperationalView(filteredItems),
    [filteredItems]
  );

  const selectedJobSeeker = useMemo(
    () => findJobSeekerByInterview(selected),
    [findJobSeekerByInterview, selected]
  );

  const submitCreate = async () => {
    clearFeedback();

    if (!session?.agentProfileId) {
      const message = "Le conseiller connecté n'est pas identifié dans la session.";
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    if (!createForm.jobSeekerId) {
      const message = 'Le demandeur est obligatoire.';
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    if (!createForm.companyId) {
      const message = "L’entreprise est obligatoire.";
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    const finalJobTitle =
      createForm.jobTitle === 'Autre'
        ? createForm.customJobTitle.trim()
        : createForm.jobTitle.trim();

    if (!finalJobTitle) {
      const message = 'Le poste visé est obligatoire.';
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    const interviewIso = buildIsoFromDateTime(
      createForm.interviewDateOnly,
      createForm.interviewTimeOnly
    );

    if (!interviewIso) {
      const message = "La date et l’heure de l’entretien sont obligatoires.";
      setErrorMessage(message);
      notifyError('Création impossible', message);
      return;
    }

    const payload = {
      jobSeekerId: Number(createForm.jobSeekerId),
      companyId: Number(createForm.companyId),
      agentProfileId: Number(session.agentProfileId),
      jobTitle: finalJobTitle,
      interviewDate: interviewIso,
      location: createForm.location.trim() || undefined,
      mode: createForm.mode.trim() || undefined,
    };

    setCreating(true);

    try {
      const created = await createInterview(payload);
      setSuccessMessage("L’entretien a été programmé avec succès.");
      notifySuccess(
        'Entretien créé',
        `L’entretien pour ${created?.jobSeekerName || 'le demandeur'} a bien été programmé.`
      );
      setShowCreateModal(false);
      setCreateForm(emptyCreateForm());
      await loadAll();
    } catch (error: any) {
      const message = normalizeError(error);
      setErrorMessage(message);
      notifyError('Erreur de création', message);
    } finally {
      setCreating(false);
    }
  };

  const openDetails = (item: InterviewResponse) => {
    const followSplit = splitIsoDateTime((item as any).followUpAt);
    const hiredSplit = splitIsoDateTime((item as any).hiredAt);

    setSelected(item);
    setUpdateForm({
      status: item.status || 'CONFIRMED',
      feedback: (item as any).feedback || '',
      applicantFeedback: (item as any).applicantFeedback || '',
      companyFeedback: (item as any).companyFeedback || '',
      noShowReason: (item as any).noShowReason || '',
      followUpDecision: item.followUpDecision || '',
      followUpDateOnly: followSplit.dateOnly,
      followUpTimeOnly: followSplit.timeOnly || '09:00',
      proposedContractType: (item as any).proposedContractType || '',
      hiredDateOnly: hiredSplit.dateOnly,
      hiredTimeOnly: hiredSplit.timeOnly || '08:00',
    });
  };

  const submitUpdate = async () => {
    if (!selected?.id) return;

    clearFeedback();
    setUpdating(true);

    try {
      const followUpIso = buildIsoFromDateTime(
        updateForm.followUpDateOnly,
        updateForm.followUpTimeOnly
      );
      const hiredIso = buildIsoFromDateTime(
        updateForm.hiredDateOnly,
        updateForm.hiredTimeOnly
      );

      await updateInterviewStatus(selected.id, {
        status: updateForm.status,
        feedback: updateForm.feedback.trim() || undefined,
        applicantFeedback: updateForm.applicantFeedback.trim() || undefined,
        companyFeedback: updateForm.companyFeedback.trim() || undefined,
        noShowReason: updateForm.noShowReason.trim() || undefined,
        followUpDecision: updateForm.followUpDecision.trim() || undefined,
        followUpAt: followUpIso || undefined,
        proposedContractType: updateForm.proposedContractType || undefined,
        hiredAt: hiredIso || undefined,
      });

      setSuccessMessage("Le statut de l’entretien a été mis à jour avec succès.");
      notifySuccess('Entretien mis à jour', 'La mise à jour de l’entretien a bien été enregistrée.');
      setSelected(null);
      await loadAll();
    } catch (error: any) {
      const message = normalizeError(error);
      setErrorMessage(message);
      notifyError('Erreur de mise à jour', message);
    } finally {
      setUpdating(false);
    }
  };

  const openPnpeCard = (jobSeeker: JobSeekerResponse | null) => {
    const pnpeCard = (jobSeeker as any)?.pnpeCard;
    if (!jobSeeker || !pnpeCard?.cardNumber) {
      setErrorMessage("Carte PNPE non disponible pour ce demandeur.");
      return;
    }
    setCardViewer({ visible: true, jobSeeker });
  };

  const printCard = () => {
    if (Platform.OS !== 'web' || !cardViewer.jobSeeker) return;

    const js: any = cardViewer.jobSeeker;
    const pnpeCard = js?.pnpeCard;
    const safeName = `${js.firstName || ''} ${js.lastName || ''}`
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const win = window.open('', '_blank', 'width=1200,height=800');
    if (!win) return;
    printRef.current = win;

    win.document.write(`<!doctype html><html><head>
      <meta charset="utf-8">
      <title>Carte PNPE — ${safeName}</title>
      <style>
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:Arial,Helvetica,sans-serif;background:#eef2f7;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}
        .card{width:856px;height:540px;border-radius:28px;overflow:hidden;position:relative;
          background:linear-gradient(135deg,#0d1b3e 0%,#1a3a7a 50%,#0d1b3e 100%);
          color:#fff;padding:32px;display:flex;flex-direction:column;justify-content:space-between;
          box-shadow:0 40px 80px rgba(13,27,62,0.35)}
        .card:before{content:'';position:absolute;top:-120px;right:-80px;width:400px;height:400px;border-radius:50%;background:radial-gradient(circle,rgba(59,130,246,.25),transparent 70%)}
        .top{display:flex;justify-content:space-between;align-items:flex-start}
        .eyebrow{font-size:11px;font-weight:800;letter-spacing:3px;color:#93c5fd;text-transform:uppercase;margin-bottom:8px}
        .title{font-size:30px;font-weight:900;line-height:1}
        .subtitle{margin-top:6px;font-size:13px;color:#bfdbfe;font-weight:600}
        .badge{padding:8px 18px;border-radius:999px;border:1px solid rgba(134,239,172,.45);background:rgba(134,239,172,.15);font-size:12px;font-weight:900;color:#86efac}
        .middle{display:grid;grid-template-columns:1fr auto;gap:24px;align-items:center}
        .info-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
        .field .lbl{font-size:10px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#93c5fd;margin-bottom:4px}
        .field .val{font-size:16px;font-weight:900;color:#fff}
        .field .val.sm{font-size:13px}
        .qr-wrap{width:200px;height:200px;background:#fff;border-radius:20px;padding:12px;display:flex;align-items:center;justify-content:center}
        .qr-wrap img{width:100%;height:100%;object-fit:contain}
        .footer{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
        .footer-box{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:10px 14px}
        .footer-lbl{font-size:10px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#93c5fd;margin-bottom:4px}
        .footer-val{font-size:13px;font-weight:800;color:#fff}
        @media print{body{background:#fff;padding:0}.card{box-shadow:none}}
      </style>
    </head><body>
      <div class="card">
        <div class="top">
          <div>
            <div class="eyebrow">République Gabonaise • PNPE</div>
            <div class="title">Carte d'identité PNPE</div>
            <div class="subtitle">Carte professionnelle demandeur d'emploi</div>
          </div>
          <div class="badge">${pnpeCard?.status || 'ACTIVE'}</div>
        </div>

        <div class="middle">
          <div class="info-grid">
            <div class="field"><div class="lbl">Nom complet</div><div class="val">${safeName}</div></div>
            <div class="field"><div class="lbl">N° Dossier</div><div class="val sm">${js.dossierNumber || '—'}</div></div>
            <div class="field"><div class="lbl">N° OPEN</div><div class="val sm">${js.openNumber || '—'}</div></div>
            <div class="field"><div class="lbl">Carte PNPE</div><div class="val sm">${pnpeCard?.cardNumber || '—'}</div></div>
            <div class="field"><div class="lbl">Ville</div><div class="val sm">${js.city || '—'}</div></div>
            <div class="field"><div class="lbl">Téléphone</div><div class="val sm">${js.phone || '—'}</div></div>
            <div class="field"><div class="lbl">Agence</div><div class="val sm">${js.agencyName || '—'}</div></div>
            <div class="field"><div class="lbl">Compétence</div><div class="val sm">${js.primarySkill || '—'}</div></div>
          </div>
          <div class="qr-wrap">${pnpeCard?.qrCodeBase64 ? `<img src="${pnpeCard.qrCodeBase64}" alt="QR PNPE"/>` : ''}</div>
        </div>

        <div class="footer">
          <div class="footer-box"><div class="footer-lbl">Statut</div><div class="footer-val">${pnpeCard?.status || 'ACTIVE'}</div></div>
          <div class="footer-box"><div class="footer-lbl">PNPE</div><div class="footer-val">${pnpeCard?.cardNumber || '—'}</div></div>
          <div class="footer-box"><div class="footer-lbl">Demandeur</div><div class="footer-val">${safeName}</div></div>
        </div>
      </div>
      <script>setTimeout(()=>{window.focus();window.print();},400)</script>
    </body></html>`);
    win.document.close();
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Entretiens"
        subtitle="Programmation, suivi, statut, décisions et carte PNPE."
        rightLabel="Menu"
        onRightPress={() => navigation.openDrawer()}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.royal}
          />
        }
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <View style={styles.heroGlow} />
          <View style={styles.heroHeader}>
            <View style={styles.heroIconBox}>
              <MaterialCommunityIcons name="calendar-account-outline" size={24} color="#FFFFFF" />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>PNPE • MODULE ENTRETIENS</Text>
              <Text style={styles.heroTitle}>Programmation et suivi global des entretiens</Text>
              <Text style={styles.heroSubtitle}>
                Tableau premium, lecture complète du cycle d’entretien, décision de suivi
                et carte PNPE du demandeur quand elle existe.
              </Text>
            </View>
          </View>

          <View style={styles.kpiGrid}>
            {[
              { label: 'Entretiens', value: stats.total, color: '#FFFFFF', icon: 'calendar-outline' as const },
              { label: 'Planifiés', value: stats.scheduled, color: '#67E8F9', icon: 'time-outline' as const },
              { label: 'Confirmés', value: stats.confirmed, color: '#C4B5FD', icon: 'checkmark-circle-outline' as const },
              { label: 'Terminés', value: stats.completed, color: '#86EFAC', icon: 'checkmark-done-outline' as const },
              { label: 'Absents', value: stats.noShow, color: '#FCA5A5', icon: 'close-circle-outline' as const },
              { label: 'Recrutés', value: stats.hired, color: '#BBF7D0', icon: 'briefcase-outline' as const },
            ].map((card) => (
              <View key={card.label} style={styles.kpiCard}>
                <Ionicons name={card.icon} size={18} color={card.color} />
                <Text style={[styles.kpiValue, { color: card.color }]}>{card.value}</Text>
                <Text style={styles.kpiLabel}>{card.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {!!successMessage && (
          <View style={styles.feedbackSuccess}>
            <Ionicons name="checkmark-circle" size={18} color="#047857" />
            <Text style={styles.feedbackSuccessText}>{successMessage}</Text>
          </View>
        )}

        {!!errorMessage && (
          <View style={styles.feedbackError}>
            <Ionicons name="alert-circle" size={18} color="#B91C1C" />
            <Text style={styles.feedbackErrorText}>{errorMessage}</Text>
          </View>
        )}

        <SectionCard
          title={isAdminView ? 'Pilotage stratégique' : 'Lecture opérationnelle'}
          subtitle="Filtres métier et création rapide d’entretien."
        >
          <View style={styles.filtersGrid}>
            <FormField
              label="Recherche"
              value={keyword}
              onChangeText={setKeyword}
              placeholder="Demandeur, entreprise, poste, lieu, feedback..."
            />

            <View style={styles.filtersRow}>
              <View style={styles.filterBlock}>
                <Text style={styles.filterLabel}>Statut</Text>
                <View style={styles.pickerShell}>
                  <Picker selectedValue={statusFilter} onValueChange={(v) => setStatusFilter(String(v))}>
                    <Picker.Item label="Tous les statuts" value="ALL" />
                    {INTERVIEW_STATUS_OPTIONS.map((item) => (
                      <Picker.Item key={item.value} label={item.label} value={item.value} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={styles.filterBlock}>
                <Text style={styles.filterLabel}>Entreprise</Text>
                <View style={styles.pickerShell}>
                  <Picker selectedValue={companyFilter} onValueChange={(v) => setCompanyFilter(String(v))}>
                    <Picker.Item label="Toutes les entreprises" value="ALL" />
                    {companyNames.map((item) => (
                      <Picker.Item key={item} label={item} value={item} />
                    ))}
                  </Picker>
                </View>
              </View>
            </View>

            <View style={styles.filterBlock}>
              <Text style={styles.filterLabel}>Mode</Text>
              <View style={styles.pickerShell}>
                <Picker selectedValue={modeFilter} onValueChange={(v) => setModeFilter(String(v))}>
                  <Picker.Item label="Tous les modes" value="ALL" />
                  {INTERVIEW_MODE_OPTIONS.map((item) => (
                    <Picker.Item key={item.value} label={item.label} value={item.value} />
                  ))}
                </Picker>
              </View>
            </View>
          </View>

          <View style={styles.actionRow}>
            <PrimaryButton label="Programmer un entretien" onPress={() => setShowCreateModal(true)} />
            <PrimaryButton
              label="Réinitialiser"
              variant="outline"
              onPress={() => {
                setKeyword('');
                setStatusFilter('ALL');
                setCompanyFilter('ALL');
                setModeFilter('ALL');
              }}
            />
          </View>
        </SectionCard>

        <SectionCard
          title="Tableau des entretiens"
          subtitle="Toutes les données clés visibles directement dans une seule vue."
        >
          {loading ? (
            <View style={styles.loaderBox}>
              <ActivityIndicator size="large" color={colors.royal} />
              <Text style={styles.loaderText}>Chargement des entretiens...</Text>
            </View>
          ) : orderedItems.length === 0 ? (
            <ListEmpty
              title="Aucun entretien trouvé"
              subtitle="Aucun entretien ne correspond aux filtres actuels."
            />
          ) : (
            <View style={styles.tableShell}>
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View style={{ minWidth: 1560 }}>
                  <View style={styles.tableHead}>
                    {[
                      '#',
                      'Demandeur',
                      'Entreprise',
                      'Poste',
                      'Date / heure',
                      'Lieu',
                      'Mode',
                      'Agent',
                      'Statut',
                      'Suite',
                      'Carte PNPE',
                      'Actions',
                    ].map((h, idx) => (
                      <Text
                        key={h}
                        style={[
                          styles.th,
                          [
                            styles.cIdx,
                            styles.cName,
                            styles.cCompany,
                            styles.cJob,
                            styles.cDate,
                            styles.cLocation,
                            styles.cMode,
                            styles.cAgent,
                            styles.cStatus,
                            styles.cFollow,
                            styles.cCard,
                            styles.cActions,
                          ][idx],
                        ]}
                      >
                        {h}
                      </Text>
                    ))}
                  </View>

                  {orderedItems.map((item, index) => {
                    const meta = getInterviewStatusMeta(item.status);
                    const linkedJobSeeker = findJobSeekerByInterview(item);
                    const hasCard = !!(linkedJobSeeker as any)?.pnpeCard?.cardNumber;

                    return (
                      <View
                        key={item.id}
                        style={[styles.tableRow, index % 2 === 1 && styles.tableRowAlt]}
                      >
                        <Text style={[styles.td, styles.cIdx]}>{index + 1}</Text>
                        <Text style={[styles.td, styles.cName]}>{item.jobSeekerName || '—'}</Text>
                        <Text style={[styles.td, styles.cCompany]}>{item.companyName || '—'}</Text>
                        <Text style={[styles.td, styles.cJob]}>{item.jobTitle || '—'}</Text>
                        <Text style={[styles.td, styles.cDate]}>{safeDateTime(item.interviewDate)}</Text>
                        <Text style={[styles.td, styles.cLocation]}>{item.location || '—'}</Text>
                        <Text style={[styles.td, styles.cMode]}>{item.mode || '—'}</Text>
                        <Text style={[styles.td, styles.cAgent]}>{item.agentName || '—'}</Text>

                        <View style={[styles.cStatus, styles.centered]}>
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

                        <Text style={[styles.td, styles.cFollow]}>
                          {item.followUpDecision || 'Non renseignée'}
                        </Text>

                        <View style={[styles.cCard, styles.centered]}>
                          {hasCard ? (
                            <Pressable
                              style={styles.cardActionBtn}
                              onPress={() => openPnpeCard(linkedJobSeeker)}
                            >
                              <Ionicons name="card-outline" size={13} color="#fff" />
                              <Text style={styles.cardActionText}>Voir</Text>
                            </Pressable>
                          ) : (
                            <Text style={styles.muted}>—</Text>
                          )}
                        </View>

                        <View style={[styles.cActions, styles.centered]}>
                          <Pressable style={styles.openBtn} onPress={() => openDetails(item)}>
                            <Ionicons name="eye-outline" size={14} color="#fff" />
                            <Text style={styles.openBtnText}>Fiche</Text>
                          </Pressable>
                        </View>
                      </View>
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
            title="Programmer un entretien"
            subtitle="Création alignée au backend."
            rightLabel="Fermer"
            onRightPress={() => setShowCreateModal(false)}
          />

          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <SectionCard
              title="Paramètres de création"
              subtitle="Le conseiller connecté est utilisé automatiquement."
            >
              <View style={styles.infoBanner}>
                <Ionicons name="person-circle-outline" size={16} color={colors.royal} />
                <Text style={styles.infoBannerText}>
                  Conseiller utilisé : {session?.fullName || 'Utilisateur connecté'}
                </Text>
              </View>

              <View style={styles.filterBlock}>
                <Text style={styles.filterLabel}>Demandeur</Text>
                <View style={styles.pickerShell}>
                  <Picker
                    selectedValue={createForm.jobSeekerId}
                    onValueChange={(value) =>
                      setCreateForm((prev) => ({ ...prev, jobSeekerId: String(value) }))
                    }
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
                <Text style={styles.filterLabel}>Entreprise</Text>
                <View style={styles.pickerShell}>
                  <Picker
                    selectedValue={createForm.companyId}
                    onValueChange={(value) =>
                      setCreateForm((prev) => ({ ...prev, companyId: String(value) }))
                    }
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
                <Text style={styles.filterLabel}>Poste visé</Text>
                <View style={styles.pickerShell}>
                  <Picker
                    selectedValue={createForm.jobTitle}
                    onValueChange={(value) =>
                      setCreateForm((prev) => ({ ...prev, jobTitle: String(value) }))
                    }
                  >
                    {JOB_TITLE_OPTIONS.map((item) => (
                      <Picker.Item key={item} label={item} value={item} />
                    ))}
                  </Picker>
                </View>
              </View>

              {createForm.jobTitle === 'Autre' && (
                <FormField
                  label="Poste personnalisé"
                  value={createForm.customJobTitle}
                  onChangeText={(text) => setCreateForm((prev) => ({ ...prev, customJobTitle: text }))}
                  placeholder="Ex : Coordinateur terrain"
                />
              )}

              <View style={styles.filtersRow}>
                <View style={styles.filterBlock}>
                  <Text style={styles.filterLabel}>Date</Text>
                  <View style={styles.pickerShell}>
                    <Picker
                      selectedValue={createForm.interviewDateOnly}
                      onValueChange={(value) =>
                        setCreateForm((prev) => ({ ...prev, interviewDateOnly: String(value) }))
                      }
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

                <View style={styles.filterBlock}>
                  <Text style={styles.filterLabel}>Heure</Text>
                  <View style={styles.pickerShell}>
                    <Picker
                      selectedValue={createForm.interviewTimeOnly}
                      onValueChange={(value) =>
                        setCreateForm((prev) => ({ ...prev, interviewTimeOnly: String(value) }))
                      }
                    >
                      {HOUR_OPTIONS.flatMap((hour) =>
                        MINUTE_OPTIONS.map((minute) => {
                          const value = `${hour}:${minute}`;
                          return <Picker.Item key={value} label={value} value={value} />;
                        })
                      )}
                    </Picker>
                  </View>
                </View>
              </View>

              <View style={styles.filtersRow}>
                <View style={styles.filterBlock}>
                  <Text style={styles.filterLabel}>Ville / lieu</Text>
                  <View style={styles.pickerShell}>
                    <Picker
                      selectedValue={createForm.location}
                      onValueChange={(value) =>
                        setCreateForm((prev) => ({ ...prev, location: String(value) }))
                      }
                    >
                      {CITY_OPTIONS.map((item) => (
                        <Picker.Item key={item} label={item} value={item} />
                      ))}
                    </Picker>
                  </View>
                </View>

                <View style={styles.filterBlock}>
                  <Text style={styles.filterLabel}>Mode</Text>
                  <View style={styles.pickerShell}>
                    <Picker
                      selectedValue={createForm.mode}
                      onValueChange={(value) =>
                        setCreateForm((prev) => ({ ...prev, mode: String(value) }))
                      }
                    >
                      {INTERVIEW_MODE_OPTIONS.map((item) => (
                        <Picker.Item key={item.value} label={item.label} value={item.value} />
                      ))}
                    </Picker>
                  </View>
                </View>
              </View>

              <View style={styles.actionRow}>
                <PrimaryButton label="Créer l’entretien" onPress={submitCreate} loading={creating} />
                <PrimaryButton
                  label="Réinitialiser"
                  variant="outline"
                  onPress={() => setCreateForm(emptyCreateForm())}
                />
              </View>
            </SectionCard>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={!!selected} animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={styles.container}>
          <AppHeader
            title={selected?.jobSeekerName || 'Fiche entretien'}
            subtitle="Vue complète de l’entretien."
            rightLabel="Fermer"
            onRightPress={() => setSelected(null)}
          />

          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {!selected ? (
              <View style={styles.loaderBox}>
                <ActivityIndicator size="large" color={colors.royal} />
                <Text style={styles.loaderText}>Chargement...</Text>
              </View>
            ) : (
              <>
                <View style={styles.detailHero}>
                  <View style={styles.detailGlow} />
                  <View style={styles.detailHeroTop}>
                    <View style={styles.detailIcon}>
                      <Ionicons name="briefcase-outline" size={22} color="#fff" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.detailTitle}>{selected.jobSeekerName || 'Demandeur'}</Text>
                      <Text style={styles.detailSub}>
                        {selected.companyName || 'Entreprise'} • {selected.jobTitle || 'Poste'}
                      </Text>
                      <Text style={styles.detailSub}>
                        {safeDateTime(selected.interviewDate)} • {selected.location || 'Lieu non renseigné'}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: getInterviewStatusMeta(selected.status).backgroundColor,
                          borderColor: getInterviewStatusMeta(selected.status).borderColor,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: getInterviewStatusMeta(selected.status).textColor },
                        ]}
                      >
                        {getInterviewStatusMeta(selected.status).label}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.inlineMetaRow}>
                    <CompactMeta icon="business-outline" text={selected.companyName || '—'} />
                    <CompactMeta icon="person-outline" text={selected.agentName || '—'} />
                    <CompactMeta icon="navigate-outline" text={selected.mode || '—'} />
                    <CompactMeta icon="document-text-outline" text={selected.followUpDecision || 'Suite non renseignée'} />
                  </View>
                </View>

                <SectionCard title="Synthèse de l’entretien" subtitle="Toutes les données de lecture globales.">
                  <View style={styles.infoGrid}>
                    {[
                      { label: 'Demandeur', value: selected.jobSeekerName || '—' },
                      { label: 'Entreprise', value: selected.companyName || '—' },
                      { label: 'Poste', value: selected.jobTitle || '—' },
                      { label: 'Date entretien', value: safeDateTime(selected.interviewDate) },
                      { label: 'Lieu', value: selected.location || '—' },
                      { label: 'Mode', value: selected.mode || '—' },
                      { label: 'Agent', value: selected.agentName || '—' },
                      { label: 'Statut', value: getInterviewStatusMeta(selected.status).label },
                      { label: 'Suite décidée', value: selected.followUpDecision || '—' },
                      { label: 'Feedback général', value: (selected as any).feedback || '—' },
                      { label: 'Feedback demandeur', value: (selected as any).applicantFeedback || '—' },
                      { label: 'Feedback entreprise', value: (selected as any).companyFeedback || '—' },
                      { label: 'Raison absence', value: (selected as any).noShowReason || '—' },
                      { label: 'Relance prévue', value: safeDateTime((selected as any).followUpAt) },
                      { label: 'Type contrat proposé', value: getContractTypeLabel((selected as any).proposedContractType) },
                      { label: 'Date embauche', value: safeDateTime((selected as any).hiredAt) },
                    ].map((item) => (
                      <View key={item.label} style={styles.infoCard}>
                        <Text style={styles.infoCardLabel}>{item.label}</Text>
                        <Text style={styles.infoCardValue}>{item.value}</Text>
                      </View>
                    ))}
                  </View>
                </SectionCard>

                <SectionCard
                  title="Demandeur lié"
                  subtitle="Infos du portefeuille demandeur et carte PNPE si disponible."
                >
                  {selectedJobSeeker ? (
                    <>
                      <View style={styles.infoGrid}>
                        {[
                          { label: 'Nom complet', value: `${selectedJobSeeker.firstName} ${selectedJobSeeker.lastName}` },
                          { label: 'N° Dossier', value: selectedJobSeeker.dossierNumber || '—' },
                          { label: 'N° OPEN', value: selectedJobSeeker.openNumber || '—' },
                          { label: 'Téléphone', value: selectedJobSeeker.phone || '—' },
                          { label: 'Email', value: selectedJobSeeker.email || '—' },
                          { label: 'Ville', value: selectedJobSeeker.city || '—' },
                          { label: 'Compétence', value: selectedJobSeeker.primarySkill || '—' },
                          { label: 'Agence', value: selectedJobSeeker.agencyName || '—' },
                          { label: 'Conseiller', value: selectedJobSeeker.assignedAgentName || '—' },
                          { label: 'Statut dossier', value: String(selectedJobSeeker.status || '—') },
                        ].map((item) => (
                          <View key={item.label} style={styles.infoCard}>
                            <Text style={styles.infoCardLabel}>{item.label}</Text>
                            <Text style={styles.infoCardValue}>{item.value}</Text>
                          </View>
                        ))}
                      </View>

                      {!!(selectedJobSeeker as any)?.pnpeCard?.cardNumber && (
                        <View style={styles.cardBanner}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.cardBannerTitle}>Carte PNPE disponible</Text>
                            <Text style={styles.cardBannerSub}>
                              {(selectedJobSeeker as any)?.pnpeCard?.cardNumber}
                            </Text>
                          </View>
                          <PrimaryButton
                            label="Voir la carte PNPE"
                            onPress={() => openPnpeCard(selectedJobSeeker)}
                          />
                        </View>
                      )}
                    </>
                  ) : (
                    <ListEmpty
                      title="Demandeur non relié visuellement"
                      subtitle="Le nom existe dans l’entretien, mais aucune correspondance exploitable n’a été trouvée dans la liste demandeurs chargée."
                    />
                  )}
                </SectionCard>

                <SectionCard title="Mettre à jour l’entretien" subtitle="Mise à jour complète des champs métier.">
                  <View style={styles.filterBlock}>
                    <Text style={styles.filterLabel}>Statut</Text>
                    <View style={styles.pickerShell}>
                      <Picker
                        selectedValue={updateForm.status}
                        onValueChange={(value) =>
                          setUpdateForm((prev) => ({ ...prev, status: String(value) }))
                        }
                      >
                        {INTERVIEW_STATUS_OPTIONS.map((item) => (
                          <Picker.Item key={item.value} label={item.label} value={item.value} />
                        ))}
                      </Picker>
                    </View>
                  </View>

                  <FormField
                    label="Feedback global"
                    value={updateForm.feedback}
                    onChangeText={(text) => setUpdateForm((prev) => ({ ...prev, feedback: text }))}
                    placeholder="Retour général de l’entretien"
                    multiline
                  />

                  <FormField
                    label="Feedback demandeur"
                    value={updateForm.applicantFeedback}
                    onChangeText={(text) =>
                      setUpdateForm((prev) => ({ ...prev, applicantFeedback: text }))
                    }
                    placeholder="Retour du demandeur"
                    multiline
                  />

                  <FormField
                    label="Feedback entreprise"
                    value={updateForm.companyFeedback}
                    onChangeText={(text) =>
                      setUpdateForm((prev) => ({ ...prev, companyFeedback: text }))
                    }
                    placeholder="Retour de l’entreprise"
                    multiline
                  />

                  <FormField
                    label="Raison absence"
                    value={updateForm.noShowReason}
                    onChangeText={(text) =>
                      setUpdateForm((prev) => ({ ...prev, noShowReason: text }))
                    }
                    placeholder="Renseigner si absent"
                    multiline
                  />

                  <FormField
                    label="Décision de suite"
                    value={updateForm.followUpDecision}
                    onChangeText={(text) =>
                      setUpdateForm((prev) => ({ ...prev, followUpDecision: text }))
                    }
                    placeholder="Ex : Relance, second entretien, refus..."
                  />

                  <View style={styles.filtersRow}>
                    <View style={styles.filterBlock}>
                      <Text style={styles.filterLabel}>Date relance</Text>
                      <View style={styles.pickerShell}>
                        <Picker
                          selectedValue={updateForm.followUpDateOnly}
                          onValueChange={(value) =>
                            setUpdateForm((prev) => ({ ...prev, followUpDateOnly: String(value) }))
                          }
                        >
                          <Picker.Item label="Aucune date" value="" />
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

                    <View style={styles.filterBlock}>
                      <Text style={styles.filterLabel}>Heure relance</Text>
                      <View style={styles.pickerShell}>
                        <Picker
                          selectedValue={updateForm.followUpTimeOnly}
                          onValueChange={(value) =>
                            setUpdateForm((prev) => ({ ...prev, followUpTimeOnly: String(value) }))
                          }
                        >
                          {HOUR_OPTIONS.flatMap((hour) =>
                            MINUTE_OPTIONS.map((minute) => {
                              const value = `${hour}:${minute}`;
                              return <Picker.Item key={value} label={value} value={value} />;
                            })
                          )}
                        </Picker>
                      </View>
                    </View>
                  </View>

                  <View style={styles.filterBlock}>
                    <Text style={styles.filterLabel}>Type de contrat proposé</Text>
                    <View style={styles.pickerShell}>
                      <Picker
                        selectedValue={updateForm.proposedContractType}
                        onValueChange={(value) =>
                          setUpdateForm((prev) => ({ ...prev, proposedContractType: String(value) }))
                        }
                      >
                        <Picker.Item label="Non renseigné" value="" />
                        {CONTRACT_TYPE_OPTIONS.map((item) => (
                          <Picker.Item key={item.value} label={item.label} value={item.value} />
                        ))}
                      </Picker>
                    </View>
                  </View>

                  <View style={styles.filtersRow}>
                    <View style={styles.filterBlock}>
                      <Text style={styles.filterLabel}>Date embauche</Text>
                      <View style={styles.pickerShell}>
                        <Picker
                          selectedValue={updateForm.hiredDateOnly}
                          onValueChange={(value) =>
                            setUpdateForm((prev) => ({ ...prev, hiredDateOnly: String(value) }))
                          }
                        >
                          <Picker.Item label="Aucune date" value="" />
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

                    <View style={styles.filterBlock}>
                      <Text style={styles.filterLabel}>Heure embauche</Text>
                      <View style={styles.pickerShell}>
                        <Picker
                          selectedValue={updateForm.hiredTimeOnly}
                          onValueChange={(value) =>
                            setUpdateForm((prev) => ({ ...prev, hiredTimeOnly: String(value) }))
                          }
                        >
                          {HOUR_OPTIONS.flatMap((hour) =>
                            MINUTE_OPTIONS.map((minute) => {
                              const value = `${hour}:${minute}`;
                              return <Picker.Item key={value} label={value} value={value} />;
                            })
                          )}
                        </Picker>
                      </View>
                    </View>
                  </View>

                  <View style={styles.actionRow}>
                    <PrimaryButton label="Enregistrer la mise à jour" onPress={submitUpdate} loading={updating} />
                    <PrimaryButton label="Fermer" variant="outline" onPress={() => setSelected(null)} />
                  </View>
                </SectionCard>
              </>
            )}
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={cardViewer.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setCardViewer({ visible: false, jobSeeker: null })}
      >
        <View style={styles.backdrop}>
          <View style={styles.cardModal}>
            <View style={styles.cardModalHeader}>
              <View style={styles.cardModalIcon}>
                <Ionicons name="card-outline" size={20} color="#93C5FD" />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.cardModalTitle}>Carte d’identité PNPE</Text>
                <Text style={styles.cardModalSub}>
                  {cardViewer.jobSeeker
                    ? `${cardViewer.jobSeeker.firstName} ${cardViewer.jobSeeker.lastName}`
                    : ''}
                </Text>
              </View>

              <Pressable
                style={styles.closeIconBtn}
                onPress={() => setCardViewer({ visible: false, jobSeeker: null })}
              >
                <Ionicons name="close-outline" size={20} color="#0F172A" />
              </Pressable>
            </View>

            {cardViewer.jobSeeker && (
              <>
                <View style={styles.pnpeCard}>
                  <View style={styles.pnpeGlow} />

                  <View style={styles.pnpeTop}>
                    <View>
                      <Text style={styles.pnpeEyebrow}>République Gabonaise • PNPE</Text>
                      <Text style={styles.pnpeTitle}>Carte d'identité PNPE</Text>
                      <Text style={styles.pnpeSub}>Carte professionnelle demandeur d'emploi</Text>
                    </View>

                    <View style={styles.pnpeStatus}>
                      <Text style={styles.pnpeStatusText}>
                        {(cardViewer.jobSeeker as any)?.pnpeCard?.status || 'ACTIVE'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.pnpeBody}>
                    <View style={styles.pnpeInfoGrid}>
                      {[
                        {
                          label: 'Nom complet',
                          value: `${cardViewer.jobSeeker.firstName} ${cardViewer.jobSeeker.lastName}`,
                        },
                        { label: 'N° Dossier', value: cardViewer.jobSeeker.dossierNumber || '—' },
                        { label: 'N° OPEN', value: cardViewer.jobSeeker.openNumber || '—' },
                        {
                          label: 'Carte PNPE',
                          value: (cardViewer.jobSeeker as any)?.pnpeCard?.cardNumber || '—',
                        },
                        { label: 'Ville', value: cardViewer.jobSeeker.city || '—' },
                        { label: 'Téléphone', value: cardViewer.jobSeeker.phone || '—' },
                        { label: 'Agence', value: cardViewer.jobSeeker.agencyName || '—' },
                        { label: 'Compétence', value: cardViewer.jobSeeker.primarySkill || '—' },
                      ].map((item) => (
                        <View key={item.label} style={styles.pnpeInfoCard}>
                          <Text style={styles.pnpeInfoLabel}>{item.label}</Text>
                          <Text style={styles.pnpeInfoValue}>{item.value}</Text>
                        </View>
                      ))}
                    </View>

                    <View style={styles.qrWrap}>
                      <View style={styles.qrFrame}>
                        {(cardViewer.jobSeeker as any)?.pnpeCard?.qrCodeBase64 ? (
                          <Image
                            source={{ uri: (cardViewer.jobSeeker as any)?.pnpeCard?.qrCodeBase64 }}
                            style={styles.qrImage}
                            resizeMode="contain"
                          />
                        ) : (
                          <View style={styles.qrFallback}>
                            <Ionicons name="qr-code-outline" size={42} color="#94A3B8" />
                            <Text style={styles.qrFallbackText}>QR non disponible</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.qrCaption}>Authentification PNPE</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.actionRow}>
                  <PrimaryButton
                    label="Fermer"
                    variant="outline"
                    onPress={() => setCardViewer({ visible: false, jobSeeker: null })}
                  />
                  {Platform.OS === 'web' && (
                    <PrimaryButton label="Imprimer la carte" onPress={printCard} />
                  )}
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F8FC',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },

  hero: {
    borderRadius: 28,
    padding: 18,
    backgroundColor: '#0F172A',
    overflow: 'hidden',
  },
  heroGlow: {
    position: 'absolute',
    top: -80,
    right: -50,
    width: 260,
    height: 260,
    borderRadius: 999,
    backgroundColor: 'rgba(59,130,246,0.18)',
  },
  heroHeader: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
  },
  heroIconBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  heroEyebrow: {
    color: '#BFDBFE',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
  },
  heroSubtitle: {
    color: '#CBD5E1',
    marginTop: 6,
    lineHeight: 21,
  },

  kpiGrid: {
    marginTop: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  kpiCard: {
    minWidth: 120,
    flexGrow: 1,
    borderRadius: 20,
    padding: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 6,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '900',
  },
  kpiLabel: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '800',
  },

  feedbackSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  feedbackSuccessText: {
    flex: 1,
    color: '#065F46',
    fontWeight: '800',
  },
  feedbackError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  feedbackErrorText: {
    flex: 1,
    color: '#991B1B',
    fontWeight: '800',
  },

  filtersGrid: {
    gap: 12,
  },
  filtersRow: {
    flexDirection: 'row',
    gap: 12,
  },
  filterBlock: {
    flex: 1,
    gap: 8,
  },
  filterLabel: {
    color: '#334155',
    fontWeight: '800',
    fontSize: 12,
  },
  pickerShell: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    flexWrap: 'wrap',
  },

  loaderBox: {
    paddingVertical: 34,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loaderText: {
    color: '#64748B',
    fontWeight: '700',
  },

  tableShell: {
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  tableHead: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    minHeight: 52,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  th: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0F172A',
    paddingHorizontal: 8,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 78,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FFF',
  },
  tableRowAlt: {
    backgroundColor: '#FCFDFE',
  },
  td: {
    color: '#334155',
    fontWeight: '700',
    paddingHorizontal: 8,
    fontSize: 12,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },

  cIdx: { width: 50 },
  cName: { width: 190 },
  cCompany: { width: 190 },
  cJob: { width: 170 },
  cDate: { width: 170 },
  cLocation: { width: 140 },
  cMode: { width: 120 },
  cAgent: { width: 160 },
  cStatus: { width: 150 },
  cFollow: { width: 180 },
  cCard: { width: 120 },
  cActions: { width: 120 },

  statusBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadgeText: {
    fontWeight: '900',
    fontSize: 11,
  },

  cardActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#2563EB',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  cardActionText: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 12,
  },
  muted: {
    color: '#94A3B8',
    fontWeight: '800',
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  openBtnText: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 12,
  },

  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#EEF4FF',
    borderWidth: 1,
    borderColor: '#CFE0FF',
    marginBottom: 12,
  },
  infoBannerText: {
    color: '#1D4ED8',
    fontWeight: '800',
  },

  detailHero: {
    borderRadius: 28,
    padding: 18,
    backgroundColor: '#0F172A',
    overflow: 'hidden',
  },
  detailGlow: {
    position: 'absolute',
    top: -70,
    right: -30,
    width: 220,
    height: 220,
    borderRadius: 999,
    backgroundColor: 'rgba(59,130,246,0.18)',
  },
  detailHeroTop: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  detailIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
  },
  detailSub: {
    color: '#CBD5E1',
    marginTop: 4,
    fontWeight: '700',
  },
  inlineMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 16,
  },
  compactMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  compactMetaText: {
    color: '#0F172A',
    fontWeight: '800',
    fontSize: 12,
  },

  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  infoCard: {
    minWidth: 160,
    flexGrow: 1,
    backgroundColor: '#FFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  infoCardLabel: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 6,
  },
  infoCardValue: {
    color: '#0F172A',
    fontWeight: '900',
  },

  cardBanner: {
    marginTop: 14,
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  cardBannerTitle: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 15,
  },
  cardBannerSub: {
    color: '#C4B5FD',
    fontWeight: '800',
    marginTop: 4,
  },

  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  cardModal: {
    width: '100%',
    maxWidth: 1100,
    backgroundColor: '#F8FAFC',
    borderRadius: 28,
    padding: 18,
  },
  cardModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  cardModalIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardModalTitle: {
    color: '#0F172A',
    fontWeight: '900',
    fontSize: 18,
  },
  cardModalSub: {
    color: '#64748B',
    fontWeight: '700',
    marginTop: 4,
  },
  closeIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  pnpeCard: {
    borderRadius: 28,
    padding: 20,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
  },
  pnpeGlow: {
    position: 'absolute',
    right: -50,
    top: -90,
    width: 260,
    height: 260,
    borderRadius: 999,
    backgroundColor: 'rgba(59,130,246,0.20)',
  },
  pnpeTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 18,
  },
  pnpeEyebrow: {
    color: '#BFDBFE',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 8,
  },
  pnpeTitle: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: '900',
  },
  pnpeSub: {
    color: '#CBD5E1',
    marginTop: 4,
    fontWeight: '700',
  },
  pnpeStatus: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(34,197,94,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(134,239,172,0.28)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  pnpeStatusText: {
    color: '#D1FAE5',
    fontWeight: '900',
    fontSize: 12,
  },
  pnpeBody: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 18,
    alignItems: 'stretch',
  },
  pnpeInfoGrid: {
    flex: 1,
    minWidth: 280,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  pnpeInfoCard: {
    minWidth: 145,
    flexGrow: 1,
    borderRadius: 18,
    padding: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  pnpeInfoLabel: {
    color: '#93C5FD',
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  pnpeInfoValue: {
    color: '#FFF',
    fontWeight: '900',
  },
  qrWrap: {
    width: 240,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  qrFrame: {
    width: 210,
    height: 210,
    borderRadius: 24,
    backgroundColor: '#FFF',
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrImage: {
    width: '100%',
    height: '100%',
  },
  qrFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  qrFallbackText: {
    color: '#64748B',
    fontWeight: '800',
  },
  qrCaption: {
    color: '#CBD5E1',
    fontWeight: '700',
    fontSize: 12,
  },
});