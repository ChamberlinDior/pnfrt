import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import {
  ActivityIndicator,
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
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';

import AppHeader from '@/components/AppHeader';
import ListEmpty from '@/components/ListEmpty';
import SectionCard from '@/components/SectionCard';
import PrimaryButton from '@/components/PrimaryButton';
import { colors, shadows } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

import {
  createInternalPreRegistration,
  fetchPreRegistrations,
  markReadyForCounselor,
  confirmCounselorConnection,
  validatePreRegistration,
} from '@/api/preRegistrations';
import { fetchCounselors } from '@/api/references';
import {
  fetchDocuments,
  uploadDocument,
  buildDocumentPreviewUrl,
  buildDocumentDownloadUrl,
  buildOfficeViewerUrl,
  getPreferredDocumentViewerUrl,
  getDocumentKind,
  isPreviewableDocument,
  openDocument,
  downloadDocument,
} from '@/api/documents';

import {
  CounselorReference,
  DocumentResponse,
  PreRegistrationRequest,
  PreRegistrationResponse,
} from '@/types';

// ─── Web iframe helpers ──────────────────────────────────────────────────────

const WebPreviewFrame = ({ uri, title }: { uri: string; title: string }) => {
  if (Platform.OS !== 'web' || !uri) return null;

  return React.createElement('iframe', {
    src: uri,
    title,
    style: {
      width: '100%',
      height: '100%',
      border: '0',
      borderRadius: '18px',
      backgroundColor: '#FFFFFF',
    },
  });
};

const WebVideoFrame = ({ uri }: { uri: string }) => {
  if (Platform.OS !== 'web' || !uri) return null;

  return React.createElement('video', {
    src: uri,
    controls: true,
    style: {
      width: '100%',
      height: '100%',
      borderRadius: '18px',
      backgroundColor: '#000',
    },
  });
};

const WebOfficeFrame = ({ uri, title }: { uri: string; title: string }) => {
  if (Platform.OS !== 'web' || !uri) return null;

  return React.createElement('iframe', {
    src: uri,
    title,
    style: {
      width: '100%',
      height: '100%',
      border: '0',
      borderRadius: '18px',
      backgroundColor: '#FFFFFF',
    },
  });
};

// ─── Types ───────────────────────────────────────────────────────────────────

type UploadState = {
  documentType: string;
  side: string;
  label: string;
  documentNumber: string;
};

type PendingFile = {
  localId: string;
  asset: DocumentPicker.DocumentPickerAsset;
  documentType: string;
  side: string;
  label: string;
  documentNumber: string;
};

type ActionMenuState = { visible: boolean; item: PreRegistrationResponse | null };
type CardViewerState = { visible: boolean; item: PreRegistrationResponse | null };

type DocumentViewerState = {
  visible: boolean;
  item: PreRegistrationResponse | null;
  document: DocumentResponse | null;
};

type DocSummary = {
  totalRequired: number;
  providedRequired: number;
  missingRequired: number;
  providedDocuments: number;
};

type LogEntry = {
  id: string;
  time: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  action: string;
  message: string;
  data?: string;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; text: string; bg: string; border: string }> = {
  DRAFT: { label: 'Brouillon', text: '#1E40AF', bg: '#EFF6FF', border: '#BFDBFE' },
  SUBMITTED: { label: 'Soumise', text: '#92400E', bg: '#FFF7ED', border: '#FED7AA' },
  DOCUMENTS_PENDING: { label: 'Documents en attente', text: '#92400E', bg: '#FFF7ED', border: '#FED7AA' },
  READY_FOR_COUNSELOR: { label: 'Prêt pour conseiller', text: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE' },
  VALIDATED: { label: 'Prise en charge', text: '#0F766E', bg: '#ECFEFF', border: '#A7F3D0' },
  REJECTED: { label: 'Rejetée', text: '#B91C1C', bg: '#FEF2F2', border: '#FECACA' },
  CONVERTED_TO_JOB_SEEKER: { label: 'Convertie', text: '#047857', bg: '#ECFDF5', border: '#86EFAC' },
};

const DOCUMENT_TYPES = [
  { value: 'CV', label: 'CV' },
  { value: 'COVER_LETTER', label: 'Lettre de motivation' },
  { value: 'CNI', label: "Carte nationale d'identité" },
  { value: 'CNIE', label: "CNI électronique" },
  { value: 'PASSPORT', label: 'Passeport' },
  { value: 'CARTE_DE_SEJOUR', label: 'Carte de séjour' },
  { value: 'PERMIS_DE_CONDUIRE', label: 'Permis de conduire' },
  { value: 'ATTESTATION_NIP', label: 'Attestation NIP' },
  { value: 'NIF', label: 'NIF' },
  { value: 'ACTE_DE_NAISSANCE', label: 'Acte de naissance' },
  { value: 'DIPLOME', label: 'Diplôme' },
  { value: 'CERTIFICAT', label: 'Certificat' },
  { value: 'ATTESTATION', label: 'Attestation' },
  { value: 'PHOTO_IDENTITE', label: "Photo d'identité" },
  { value: 'JUSTIFICATIF_DOMICILE', label: 'Justificatif de domicile' },
  { value: 'AUTRE', label: 'Autre document' },
];

const DOCUMENT_SIDES = [
  { value: 'RECTO', label: 'Recto' },
  { value: 'VERSO', label: 'Verso' },
  { value: 'RECTO_VERSO', label: 'Recto / Verso' },
  { value: 'FULL', label: 'Document complet' },
  { value: 'NOT_APPLICABLE', label: 'Non applicable' },
];

const EDUCATION_LEVELS = [
  'Sans diplôme',
  'Primaire',
  'Collège',
  'Lycée',
  'BEPC',
  'BAC',
  'BAC+2',
  'BAC+3',
  'BAC+5',
  'Doctorat',
];

const SKILLS_LIST = [
  'INFORMATIQUE',
  'COMPTABILITE',
  'SECRETARIAT',
  'LOGISTIQUE',
  'MECANIQUE',
  'ELECTRICITE',
  'BATIMENT',
  'RESSOURCES_HUMAINES',
  'MARKETING',
  'COMMUNICATION',
  'COMMERCE',
  'VENTE',
  'CUISINE',
  'HOTELLERIE',
  'NETTOYAGE',
  'SECURITE',
  'CHAUFFEUR',
  'SANTE',
  'AGRICULTURE',
  'PEINTURE',
  'COIFFURE',
];

const GABON_CITIES = [
  'Libreville',
  'Port-Gentil',
  'Franceville',
  'Oyem',
  'Moanda',
  'Mouila',
  'Lambaréné',
  'Tchibanga',
  'Koulamoutou',
  'Makokou',
  'Bitam',
  'Gamba',
  'Mayumba',
  'Mitzic',
  'Ndendé',
  'Ntoum',
  'Kango',
  'Lastoursville',
  'Okondja',
  'Mimongo',
  'Medouneu',
  'Omboué',
  'Booué',
  'Fougamou',
  'Moabi',
  'Bifoun',
  'Donguila',
  'Nkok',
  'Cocobeach',
  'Akanda',
  'Owendo',
];

const REQUIRED_DOC_GROUPS = [
  {
    key: 'IDENTITE',
    types: ['CNI', 'CNIE', 'PASSPORT', 'CARTE_DE_SEJOUR', 'PERMIS_DE_CONDUIRE', 'NIF', 'ATTESTATION_NIP'],
  },
  { key: 'CV', types: ['CV'] },
  { key: 'DIPLOME', types: ['DIPLOME'] },
  { key: 'CERTIFICAT', types: ['CERTIFICAT'] },
  { key: 'ATTESTATION', types: ['ATTESTATION'] },
  { key: 'PHOTO_IDENTITE', types: ['PHOTO_IDENTITE'] },
  { key: 'JUSTIFICATIF_DOMICILE', types: ['JUSTIFICATIF_DOMICILE'] },
  { key: 'COVER_LETTER', types: ['COVER_LETTER'] },
] as const;

const ALL_STATUSES = [
  'ALL',
  'DRAFT',
  'SUBMITTED',
  'DOCUMENTS_PENDING',
  'READY_FOR_COUNSELOR',
  'VALIDATED',
  'CONVERTED_TO_JOB_SEEKER',
];

const BLANK_FORM: PreRegistrationRequest = {
  firstName: '',
  lastName: '',
  phone: '',
  email: '',
  city: '',
  educationLevel: '',
  primarySkill: '',
  projectSummary: '',
  autonomousOnPortal: false,
  hasRequiredDocuments: false,
  registrationChannel: 'AGENCY',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const normalizeError = (e: any): string => {
  if (!e) return 'Erreur inconnue.';
  if (typeof e === 'string') return e;
  if (e?.message) return e.message;
  if (e?.response?.data?.message) return e.response.data.message;
  if (e?.response?.data?.error) return e.response.data.error;
  if (typeof e?.response?.data === 'string') return e.response.data;
  return "Impossible de terminer l'opération.";
};

const safeJSON = (d: unknown) => {
  try {
    return JSON.stringify(d, null, 2);
  } catch {
    return String(d);
  }
};

const statusMeta = (s?: string) =>
  STATUS_CONFIG[(s || '').toUpperCase()] ?? {
    label: s || 'Inconnu',
    text: '#475569',
    bg: '#F8FAFC',
    border: '#E2E8F0',
  };

const channelLabel = (c?: string) =>
  ({
    home: 'Portail public',
    agency: 'Agence',
    assisted_scan_pole: 'Pôle scan',
  }[(c || '').toLowerCase()] ??
    c ??
    '—');

const counselorName = (c?: CounselorReference) => c?.fullName || c?.agentCode || 'Conseiller';

const formatDT = (v?: string | null) => {
  if (!v) return '—';
  const d = new Date(v);
  return isNaN(d.getTime()) ? v : d.toLocaleString('fr-FR');
};

const defaultSide = (t: string) =>
  ['CNI', 'CNIE', 'PERMIS_DE_CONDUIRE'].includes(t)
    ? 'RECTO_VERSO'
    : ['CV', 'DIPLOME', 'CERTIFICAT', 'ATTESTATION', 'COVER_LETTER'].includes(t)
      ? 'FULL'
      : 'NOT_APPLICABLE';

const buildDocNumber = (type: string, idx: number) =>
  `${(type || 'AUTRE').replace(/[^A-Z]/g, '').slice(0, 6) || 'AUTRE'}-${new Date().getFullYear()}-${String(idx + 1).padStart(3, '0')}`;

const normalizeArray = <T,>(r: any): T[] =>
  Array.isArray(r) ? r : Array.isArray(r?.content) ? r.content : Array.isArray(r?.data) ? r.data : [];

const buildDocSummary = (docs: DocumentResponse[]): DocSummary => {
  const types = docs.map(d => String(d.documentType || '').toUpperCase().trim());
  const provided = REQUIRED_DOC_GROUPS.filter(g => types.some(t => g.types.includes(t as any))).length;

  return {
    totalRequired: REQUIRED_DOC_GROUPS.length,
    providedRequired: provided,
    missingRequired: REQUIRED_DOC_GROUPS.length - provided,
    providedDocuments: docs.length,
  };
};

const agencyLabel = (item: PreRegistrationResponse, session: any) =>
  item.agencyName?.trim() || session?.agencyName || session?.agency?.name || 'Agence en attente';

const counselorPresentation = (item: PreRegistrationResponse) => {
  const s = (item.status || '').toUpperCase();

  if (s === 'VALIDATED' || s === 'CONVERTED_TO_JOB_SEEKER') {
    return {
      title: 'Agent traitant',
      value: item.counselorName?.trim() || 'Non renseigné',
      sub: 'Conseiller ayant pris en charge le dossier',
    };
  }

  if (s === 'READY_FOR_COUNSELOR') {
    return {
      title: 'Attribution',
      value: 'En attente de prise en charge',
      sub: 'Dossier transmis, en attente conseiller',
    };
  }

  return {
    title: 'Attribution',
    value: 'Non attribué',
    sub: 'Aucune liaison active',
  };
};

const scanPresentation = (item: PreRegistrationResponse) =>
  item.pnpeCard?.cardNumber
    ? {
        title: 'Transmission scan',
        value: 'Terminée',
        sub: item.documentsVerifiedByName
          ? `Par ${item.documentsVerifiedByName} — ${formatDT(item.documentsVerifiedAt)}`
          : formatDT(item.documentsVerifiedAt),
        success: true,
      }
    : {
        title: 'Transmission scan',
        value: 'En attente',
        sub: 'Le pôle scan doit transmettre le dossier.',
        success: false,
      };

const documentTypeLabel = (value?: string) => {
  const found = DOCUMENT_TYPES.find(d => d.value === value);
  return found?.label || value || 'Document';
};

const documentSideLabel = (value?: string) => {
  const found = DOCUMENT_SIDES.find(d => d.value === value);
  return found?.label || value || '—';
};

const getDocumentIcon = (document: Partial<DocumentResponse>) => {
  const kind = getDocumentKind(document);

  switch (kind) {
    case 'image':
      return 'image-outline';
    case 'pdf':
      return 'document-text-outline';
    case 'video':
      return 'videocam-outline';
    case 'word':
      return 'reader-outline';
    case 'spreadsheet':
      return 'grid-outline';
    case 'slides':
      return 'easel-outline';
    case 'text':
      return 'text-outline';
    default:
      return 'document-attach-outline';
  }
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function PreRegistrationsScreen({ navigation }: any) {
  const { session } = useAuth();

  const isScanner = ['ROLE_POLE_SCAN', 'ROLE_ACCUEIL'].includes(session?.role);
  const isCounselor = session?.role === 'ROLE_CONSEILLER';

  const [items, setItems] = useState<PreRegistrationResponse[]>([]);
  const [counselors, setCounselors] = useState<CounselorReference[]>([]);
  const [docsByPreReg, setDocsByPreReg] = useState<Record<number, DocumentResponse[]>>({});
  const [summaryByPreReg, setSummaryByPreReg] = useState<Record<number, DocSummary>>({});

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [docsLoadingFor, setDocsLoadingFor] = useState<number | null>(null);
  const [selectedCounselorId, setSelectedCounselorId] = useState<number | null>(null);
  const [documentViewerLoading, setDocumentViewerLoading] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [creatingForm, setCreatingForm] = useState(false);
  const [internalForm, setInternalForm] = useState<PreRegistrationRequest>(BLANK_FORM);
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [uploadModal, setUploadModal] = useState<PreRegistrationResponse | null>(null);
  const [uploadState, setUploadState] = useState<UploadState>({
    documentType: 'CV',
    side: 'FULL',
    label: '',
    documentNumber: buildDocNumber('CV', 0),
  });
  const [actionMenu, setActionMenu] = useState<ActionMenuState>({ visible: false, item: null });
  const [cardViewer, setCardViewer] = useState<CardViewerState>({ visible: false, item: null });
  const [documentViewer, setDocumentViewer] = useState<DocumentViewerState>({
    visible: false,
    item: null,
    document: null,
  });

  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [showDebug, setShowDebug] = useState(false);

  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const printRef = useRef<Window | null>(null);

  const log = useCallback((level: LogEntry['level'], action: string, message: string, data?: unknown) => {
    setLogs(prev =>
      [
        {
          id: uid(),
          time: new Date().toLocaleTimeString('fr-FR'),
          level,
          action,
          message,
          data: data == null ? undefined : safeJSON(data),
        },
        ...prev,
      ].slice(0, 40)
    );

    const fn = level === 'ERROR' ? console.error : level === 'WARN' ? console.warn : console.log;
    fn(`[PreReg][${action}] ${message}`, data);
  }, []);

  const clearFeedback = () => {
    setSuccessMsg('');
    setErrorMsg('');
  };

  const patchItem = (id: number, patch: Partial<PreRegistrationResponse>) =>
    setItems(prev => prev.map(i => (i.id === id ? { ...i, ...patch } : i)));

  const storeDocs = useCallback((id: number, docs: DocumentResponse[]) => {
    setDocsByPreReg(prev => ({ ...prev, [id]: docs }));
    setSummaryByPreReg(prev => ({ ...prev, [id]: buildDocSummary(docs) }));
  }, []);

  const loadDocs = useCallback(
    async (id: number) => {
      const raw = await fetchDocuments('PRE_REGISTRATION', id);
      const docs = normalizeArray<DocumentResponse>(raw);
      storeDocs(id, docs);
      return docs;
    },
    [storeDocs]
  );

  const preloadAllDocs = useCallback(async (rows: PreRegistrationResponse[]) => {
    const results = await Promise.allSettled(
      rows.map(r =>
        fetchDocuments('PRE_REGISTRATION', r.id).then(raw => ({
          id: r.id,
          docs: normalizeArray<DocumentResponse>(raw),
        }))
      )
    );

    const docsMap: Record<number, DocumentResponse[]> = {};
    const sumMap: Record<number, DocSummary> = {};

    results.forEach((res, i) => {
      const id = rows[i].id;
      const docs = res.status === 'fulfilled' ? res.value.docs : [];
      docsMap[id] = docs;
      sumMap[id] = buildDocSummary(docs);
    });

    setDocsByPreReg(docsMap);
    setSummaryByPreReg(sumMap);
  }, []);

  const fetchAll = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);

      try {
        const [preRegs, counselorList] = await Promise.allSettled([
          fetchPreRegistrations().then(normalizeArray<PreRegistrationResponse>),
          fetchCounselors().then(normalizeArray<CounselorReference>),
        ]);

        const rows = preRegs.status === 'fulfilled' ? preRegs.value : [];
        const counselorRows = counselorList.status === 'fulfilled' ? counselorList.value : [];

        setItems(rows);
        setCounselors(counselorRows);
        setSelectedCounselorId(prev =>
          isCounselor ? (session?.agentProfileId ?? null) : prev ?? counselorRows[0]?.id ?? null
        );

        await preloadAllDocs(rows);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isCounselor, session?.agentProfileId, preloadAllDocs]
  );

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useFocusEffect(
    useCallback(() => {
      fetchAll(true);
    }, [fetchAll])
  );

  const onRefresh = () => {
    clearFeedback();
    setRefreshing(true);
    fetchAll(true);
  };

  const toggleDocs = useCallback(
    async (item: PreRegistrationResponse) => {
      clearFeedback();

      if (expandedId === item.id) {
        setExpandedId(null);
        return;
      }

      setExpandedId(item.id);

      try {
        setDocsLoadingFor(item.id);
        await loadDocs(item.id);
      } catch (e) {
        setErrorMsg(normalizeError(e));
        log('ERROR', 'toggleDocs', 'Chargement documents échoué', e);
      } finally {
        setDocsLoadingFor(null);
      }
    },
    [expandedId, loadDocs, log]
  );

  const openUpload = (item: PreRegistrationResponse) => {
    clearFeedback();
    const count = (docsByPreReg[item.id] || []).length;

    setUploadState({
      documentType: 'CV',
      side: 'FULL',
      label: `Pièce — ${item.requestNumber}`,
      documentNumber: buildDocNumber('CV', count),
    });

    setUploadModal(item);
  };

  const pickAndUpload = async () => {
    if (!uploadModal) return;

    clearFeedback();

    const result = await DocumentPicker.getDocumentAsync({
      multiple: false,
      copyToCacheDirectory: true,
      type: '*/*',
    });

    if (result.canceled) return;

    const asset = result.assets[0];
    setUploadingId(uploadModal.id);

    try {
      log('INFO', 'upload', 'Envoi document', { id: uploadModal.id, file: asset.name });

      await uploadDocument(
        'pre-registration',
        uploadModal.id,
        {
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType || 'application/octet-stream',
          file: (asset as any).file,
        },
        {
          documentType: uploadState.documentType,
          side: uploadState.side,
          label: uploadState.label,
          documentNumber: uploadState.documentNumber,
        }
      );

      await loadDocs(uploadModal.id);
      setSuccessMsg(`Document ajouté au dossier ${uploadModal.requestNumber}.`);
      setUploadModal(null);
    } catch (e) {
      setErrorMsg(normalizeError(e));
      log('ERROR', 'upload', 'Échec envoi', e);
    } finally {
      setUploadingId(null);
    }
  };

  const addPendingFiles = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      multiple: true,
      copyToCacheDirectory: true,
      type: '*/*',
    });

    if (result.canceled) return;

    setPendingFiles(prev => [
      ...prev,
      ...result.assets.map((asset, i) => ({
        localId: uid(),
        asset,
        documentType: 'CV',
        side: 'FULL',
        label: asset.name,
        documentNumber: buildDocNumber('CV', prev.length + i),
      })),
    ]);
  };

  const updatePendingFile = (id: string, patch: Partial<PendingFile>) =>
    setPendingFiles(prev => prev.map(f => (f.localId === id ? { ...f, ...patch } : f)));

  const uploadPendingFiles = async (created: PreRegistrationResponse) => {
    for (const f of pendingFiles) {
      await uploadDocument(
        'pre-registration',
        created.id,
        {
          uri: f.asset.uri,
          name: f.asset.name,
          type: f.asset.mimeType || 'application/octet-stream',
          file: (f.asset as any).file,
        },
        {
          documentType: f.documentType,
          side: f.side,
          label: f.label,
          documentNumber: f.documentNumber,
        }
      );
    }

    await loadDocs(created.id);
  };

  const handleCreateInternal = async () => {
    clearFeedback();

    if (!internalForm.firstName?.trim() || !internalForm.lastName?.trim()) {
      setErrorMsg('Le prénom et le nom sont obligatoires.');
      return;
    }

    setCreatingForm(true);

    try {
      log('INFO', 'createInternal', 'Création', internalForm);

      const created = await createInternalPreRegistration({
        ...internalForm,
        firstName: internalForm.firstName.trim(),
        lastName: internalForm.lastName.trim(),
        phone: internalForm.phone?.trim() || '',
        email: internalForm.email?.trim() || '',
        city: internalForm.city?.trim() || '',
        projectSummary: internalForm.projectSummary?.trim() || '',
        registrationChannel: 'AGENCY',
        agencyId: session?.agencyId ?? session?.agency?.id,
      });

      await uploadPendingFiles(created);
      setInternalForm(BLANK_FORM);
      setPendingFiles([]);
      setShowForm(false);
      await fetchAll(true);
      setSuccessMsg('Préinscription créée avec succès.');
    } catch (e) {
      setErrorMsg(normalizeError(e));
      log('ERROR', 'createInternal', 'Échec', e);
    } finally {
      setCreatingForm(false);
    }
  };

  const handleScannerReady = async (item: PreRegistrationResponse) => {
    clearFeedback();

    if (!selectedCounselorId) {
      setErrorMsg('Sélectionnez un conseiller avant de transmettre.');
      return;
    }

    if (!session?.userId) {
      setErrorMsg("Impossible d'identifier l'utilisateur scanner.");
      return;
    }

    const docs = docsByPreReg[item.id] || [];
    const summary = summaryByPreReg[item.id] || buildDocSummary([]);

    if (!docs.length) {
      setErrorMsg("Aucune pièce rattachée à ce dossier.");
      return;
    }

    if (summary.missingRequired > 0) {
      setErrorMsg(`Dossier incomplet : ${summary.missingRequired} groupe(s) manquant(s).`);
      return;
    }

    setLoadingId(item.id);

    try {
      log('INFO', 'scannerReady', 'Transmission', {
        id: item.id,
        counselorId: selectedCounselorId,
      });

      const res = await markReadyForCounselor(item.id, selectedCounselorId, session.userId);

      patchItem(item.id, {
        status: res?.status || 'READY_FOR_COUNSELOR',
        counselorName: res?.counselorName || item.counselorName,
        agencyName: res?.agencyName || agencyLabel(item, session),
        documentsVerifiedByScan: res?.documentsVerifiedByScan ?? true,
        documentsVerifiedAt: res?.documentsVerifiedAt || new Date().toISOString(),
        documentsVerifiedByName: res?.documentsVerifiedByName || session?.fullName || 'Agent scan',
        pnpeCard: res?.pnpeCard || item.pnpeCard || null,
      });

      await loadDocs(item.id);
      await fetchAll(true);

      setSuccessMsg(
        res?.pnpeCard?.cardNumber
          ? `Dossier transmis. Carte PNPE ${res.pnpeCard.cardNumber} générée.`
          : `Dossier ${item.requestNumber} transmis au conseiller.`
      );

      setActionMenu({ visible: false, item: null });
    } catch (e) {
      setErrorMsg(normalizeError(e));
      log('ERROR', 'scannerReady', 'Échec', e);
    } finally {
      setLoadingId(null);
    }
  };

  const handleCounselorConnection = async (item: PreRegistrationResponse) => {
    clearFeedback();

    const counselorId = session?.agentProfileId;
    if (!counselorId) {
      setErrorMsg('agentProfileId manquant dans la session.');
      return;
    }

    if ((item.status || '').toUpperCase() !== 'READY_FOR_COUNSELOR') {
      setErrorMsg('Le dossier doit être au statut "Prêt pour conseiller".');
      return;
    }

    setLoadingId(item.id);

    try {
      const res = await confirmCounselorConnection(item.id, counselorId);

      patchItem(item.id, {
        status: res?.status || 'VALIDATED',
        counselorName: res?.counselorName || session?.fullName || 'Conseiller',
        agencyName: res?.agencyName || agencyLabel(item, session),
        pnpeCard: res?.pnpeCard || item.pnpeCard || null,
      });

      await fetchAll(true);
      setSuccessMsg(`Prise en charge de ${item.requestNumber} confirmée.`);
      setActionMenu({ visible: false, item: null });
    } catch (e) {
      setErrorMsg(normalizeError(e));
      log('ERROR', 'counselorConnection', 'Échec', e);
    } finally {
      setLoadingId(null);
    }
  };

  const handleFinalValidate = async (item: PreRegistrationResponse) => {
    clearFeedback();

    const counselorId = session?.agentProfileId;
    if (!counselorId) {
      setErrorMsg('agentProfileId manquant dans la session.');
      return;
    }

    if ((item.status || '').toUpperCase() !== 'VALIDATED') {
      setErrorMsg("Le dossier doit être en statut 'Prise en charge'.");
      return;
    }

    setLoadingId(item.id);

    try {
      const res = await validatePreRegistration(item.id, counselorId);

      patchItem(item.id, {
        status: res?.status || 'CONVERTED_TO_JOB_SEEKER',
        counselorName: res?.counselorName || session?.fullName || item.counselorName,
        agencyName: res?.agencyName || agencyLabel(item, session),
        pnpeCard: res?.pnpeCard || item.pnpeCard || null,
      });

      await fetchAll(true);
      setSuccessMsg(`Dossier ${item.requestNumber} converti en demandeur d'emploi.`);
      setActionMenu({ visible: false, item: null });
    } catch (e) {
      const msg = normalizeError(e);
      setErrorMsg(
        msg === 'Internal Server Error'
          ? "Conversion échouée côté backend lors de la création du demandeur d'emploi."
          : msg
      );
      log('ERROR', 'finalValidate', 'Échec', e);
    } finally {
      setLoadingId(null);
    }
  };

  const openCard = (item: PreRegistrationResponse) => {
    clearFeedback();

    if (!item.pnpeCard?.cardNumber) {
      setErrorMsg('Carte PNPE non disponible pour ce dossier.');
      return;
    }

    setCardViewer({ visible: true, item });
    setActionMenu({ visible: false, item: null });
  };

  const openDocumentInViewer = async (item: PreRegistrationResponse, document: DocumentResponse) => {
    clearFeedback();
    setDocumentViewerLoading(true);

    try {
      const previewUrl = buildDocumentPreviewUrl(document);
      const downloadUrl = buildDocumentDownloadUrl(document);
      const officeViewerUrl = buildOfficeViewerUrl(document);
      const preferredUrl = getPreferredDocumentViewerUrl(document);
      const previewable = isPreviewableDocument(document);
      const kind = getDocumentKind(document);

      log('INFO', 'documentViewer', 'Ouverture document', {
        preRegistrationId: item.id,
        documentId: document.id,
        kind,
        previewable,
        previewUrl,
        downloadUrl,
        officeViewerUrl,
        preferredUrl,
      });

      setDocumentViewer({
        visible: true,
        item,
        document,
      });
    } catch (e) {
      const msg = normalizeError(e);
      setErrorMsg(msg);
      log('ERROR', 'documentViewer', 'Échec ouverture modal document', e);
    } finally {
      setDocumentViewerLoading(false);
    }
  };

  const handleOpenExternally = async (document: DocumentResponse) => {
    clearFeedback();

    try {
      await openDocument(document);
      log('INFO', 'openDocument', 'Ouverture externe document réussie', {
        documentId: document.id,
      });
    } catch (e) {
      const msg = normalizeError(e);
      setErrorMsg(msg);
      log('ERROR', 'openDocument', 'Échec ouverture externe document', e);
    }
  };

  const handleDownloadDocument = async (document: DocumentResponse) => {
    clearFeedback();

    try {
      await downloadDocument(document);
      log('INFO', 'downloadDocument', 'Téléchargement document lancé', {
        documentId: document.id,
      });
    } catch (e) {
      const msg = normalizeError(e);
      setErrorMsg(msg);
      log('ERROR', 'downloadDocument', 'Échec téléchargement document', e);
    }
  };

  const printCard = () => {
    if (Platform.OS !== 'web' || !cardViewer.item) return;

    const item = cardViewer.item;
    const agency = agencyLabel(item, session);
    const safeName = `${item.firstName} ${item.lastName}`.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const qrCode = item.pnpeCard?.qrCodeBase64 || '';

    const win = window.open('', '_blank', 'width=1200,height=800');
    if (!win) return;

    printRef.current = win;

    win.document.write(`<!doctype html><html><head>
      <meta charset="utf-8">
      <title>Carte PNPE — ${safeName}</title>
      <style>
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:'Helvetica Neue',Arial,sans-serif;background:#eef2f7;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}
        .card{width:856px;height:540px;border-radius:28px;overflow:hidden;position:relative;
          background:linear-gradient(135deg,#0d1b3e 0%,#1a3a7a 50%,#0d1b3e 100%);
          color:#fff;padding:32px;display:flex;flex-direction:column;justify-content:space-between;
          box-shadow:0 40px 80px rgba(13,27,62,0.4)}
        .card::before{content:'';position:absolute;top:-120px;right:-80px;width:400px;height:400px;
          border-radius:50%;background:radial-gradient(circle,rgba(59,130,246,0.25),transparent 70%);pointer-events:none}
        .top{display:flex;justify-content:space-between;align-items:flex-start}
        .eyebrow{font-size:11px;font-weight:800;letter-spacing:3px;color:#93c5fd;text-transform:uppercase;margin-bottom:8px}
        .title{font-size:30px;font-weight:900;line-height:1}
        .subtitle{margin-top:6px;font-size:13px;color:#bfdbfe;font-weight:600}
        .badge{padding:8px 18px;border-radius:999px;border:1.5px solid rgba(134,239,172,0.5);
          background:rgba(134,239,172,0.15);font-size:12px;font-weight:900;color:#86efac}
        .middle{display:grid;grid-template-columns:1fr auto;gap:24px;align-items:center}
        .info-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
        .field .lbl{font-size:10px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#93c5fd;margin-bottom:4px}
        .field .val{font-size:16px;font-weight:900;color:#fff}
        .field .val.sm{font-size:13px}
        .qr-wrap{width:200px;height:200px;background:#fff;border-radius:20px;padding:12px;
          display:flex;align-items:center;justify-content:center}
        .qr-wrap img{width:100%;height:100%;object-fit:contain}
        .footer{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
        .footer-box{background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.12);border-radius:16px;padding:10px 14px}
        .footer-lbl{font-size:10px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#93c5fd;margin-bottom:4px}
        .footer-val{font-size:13px;font-weight:800;color:#fff}
        @media print{body{background:#fff;padding:0}; .card{box-shadow:none}}
      </style></head><body>
      <div class="card">
        <div class="top">
          <div>
            <div class="eyebrow">République Gabonaise • PNPE</div>
            <div class="title">Carte d'identité PNPE</div>
            <div class="subtitle">Carte professionnelle demandeur d'emploi</div>
          </div>
          <div class="badge">${item.pnpeCard?.status || 'ACTIVE'}</div>
        </div>
        <div class="middle">
          <div class="info-grid">
            <div class="field"><div class="lbl">Nom complet</div><div class="val">${safeName}</div></div>
            <div class="field"><div class="lbl">N° Dossier</div><div class="val sm">${item.requestNumber || '—'}</div></div>
            <div class="field"><div class="lbl">Carte PNPE</div><div class="val sm">${item.pnpeCard?.cardNumber || '—'}</div></div>
            <div class="field"><div class="lbl">Ville</div><div class="val sm">${item.city || 'Non renseignée'}</div></div>
            <div class="field"><div class="lbl">Téléphone</div><div class="val sm">${item.phone || '—'}</div></div>
          </div>
          <div class="qr-wrap">${qrCode ? `<img src="${qrCode}" alt="QR PNPE"/>` : ''}</div>
        </div>
        <div class="footer">
          <div class="footer-box"><div class="footer-lbl">Agence</div><div class="footer-val">${agency}</div></div>
          <div class="footer-box"><div class="footer-lbl">Transmission scan</div><div class="footer-val">${formatDT(item.documentsVerifiedAt)}</div></div>
          <div class="footer-box"><div class="footer-lbl">Agent scan</div><div class="footer-val">${item.documentsVerifiedByName || 'PNPE'}</div></div>
        </div>
      </div>
      <script>setTimeout(()=>{window.focus();window.print();},400)</script>
    </body></html>`);
    win.document.close();
  };

  const getActions = (item: PreRegistrationResponse) => {
    const status = (item.status || '').toUpperCase();
    const hasCard = !!item.pnpeCard?.cardNumber;
    const isAdvanced = ['READY_FOR_COUNSELOR', 'VALIDATED', 'CONVERTED_TO_JOB_SEEKER'].includes(status);

    const viewDocs = {
      key: 'docs',
      label: 'Pièces du dossier',
      icon: 'folder-open-outline',
      sub: 'Consulter les documents',
      disabled: false,
      onPress: async () => {
        setActionMenu({ visible: false, item: null });
        await toggleDocs(item);
      },
    };

    const addDoc = {
      key: 'upload',
      label: 'Ajouter une pièce',
      icon: 'cloud-upload-outline',
      sub: 'Joindre un document au dossier',
      disabled: false,
      onPress: () => {
        setActionMenu({ visible: false, item: null });
        openUpload(item);
      },
    };

    const viewCard = {
      key: 'card',
      label: 'Voir la carte PNPE',
      icon: 'card-outline',
      sub: hasCard ? "Ouvrir la carte d'identité" : 'Disponible après transmission',
      disabled: !hasCard,
      onPress: () => openCard(item),
    };

    const transmit = {
      key: 'transmit',
      label: 'Attribuer / Transmettre',
      icon: 'git-merge-outline',
      sub: hasCard ? 'Déjà transmis' : 'Transmettre au conseiller et générer carte PNPE',
      disabled: isAdvanced,
      onPress: () => handleScannerReady(item),
    };

    const takeover = {
      key: 'takeover',
      label: 'Prendre en charge',
      icon: 'person-add-outline',
      sub: 'Activer la prise en charge conseiller',
      disabled: status !== 'READY_FOR_COUNSELOR',
      onPress: () => handleCounselorConnection(item),
    };

    const convert = {
      key: 'convert',
      label: 'Valider et convertir',
      icon: 'briefcase-outline',
      sub: 'Créer le demandeur après traitement',
      disabled: status !== 'VALIDATED',
      onPress: () => handleFinalValidate(item),
    };

    if (isScanner) return [viewDocs, addDoc, transmit, viewCard];
    if (isCounselor) return [viewDocs, viewCard, takeover, convert];
    return [viewDocs, viewCard, addDoc];
  };

  const filtered = useMemo(() => {
    return items.filter(item => {
      const haystack =
        `${item.firstName} ${item.lastName} ${item.requestNumber} ${item.city || ''} ${item.email || ''} ${item.phone || ''} ${item.agencyName || ''} ${item.counselorName || ''}`.toLowerCase();

      return (
        (!search.trim() || haystack.includes(search.toLowerCase())) &&
        (filterStatus === 'ALL' || (item.status || '').toUpperCase() === filterStatus)
      );
    });
  }, [items, search, filterStatus]);

  const stats = useMemo(
    () => ({
      total: items.length,
      pending: items.filter(i =>
        ['DRAFT', 'SUBMITTED', 'DOCUMENTS_PENDING', 'READY_FOR_COUNSELOR'].includes((i.status || '').toUpperCase())
      ).length,
      advanced: items.filter(i => ['VALIDATED', 'CONVERTED_TO_JOB_SEEKER'].includes((i.status || '').toUpperCase()))
        .length,
      converted: items.filter(i => (i.status || '').toUpperCase() === 'CONVERTED_TO_JOB_SEEKER').length,
      cards: items.filter(i => !!i.pnpeCard?.cardNumber).length,
    }),
    [items]
  );

  const activeCounselorLabel = useMemo(() => {
    if (isCounselor) return session?.fullName || 'Conseiller connecté';
    return counselors.find(c => c.id === selectedCounselorId)?.fullName || 'Aucun sélectionné';
  }, [counselors, isCounselor, selectedCounselorId, session?.fullName]);

  const currentDocumentPreviewUrl = useMemo(() => {
    if (!documentViewer.document) return '';
    return buildDocumentPreviewUrl(documentViewer.document);
  }, [documentViewer.document]);

  const currentDocumentDownloadUrl = useMemo(() => {
    if (!documentViewer.document) return '';
    return buildDocumentDownloadUrl(documentViewer.document);
  }, [documentViewer.document]);

  const currentDocumentOfficeViewerUrl = useMemo(() => {
    if (!documentViewer.document) return '';
    return buildOfficeViewerUrl(documentViewer.document);
  }, [documentViewer.document]);

  const currentDocumentPreferredViewerUrl = useMemo(() => {
    if (!documentViewer.document) return '';
    return getPreferredDocumentViewerUrl(documentViewer.document);
  }, [documentViewer.document]);

  const currentDocumentKind = useMemo(() => {
    if (!documentViewer.document) return 'file';
    return getDocumentKind(documentViewer.document);
  }, [documentViewer.document]);

  const currentDocumentPreviewable = useMemo(() => {
    if (!documentViewer.document) return false;
    return isPreviewableDocument(documentViewer.document);
  }, [documentViewer.document]);

  return (
    <View style={s.container}>
      <AppHeader
        title="Préinscriptions"
        subtitle="Traitement, transmission, carte PNPE"
        rightLabel="Menu"
        onRightPress={() => navigation.openDrawer()}
      />

      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.royal} />}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.hero}>
          <View style={s.heroTop}>
            <View style={s.heroIcon}>
              <Ionicons name="briefcase-outline" size={22} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.heroEyebrow}>PNPE • TABLEAU OPÉRATIONNEL</Text>
              <Text style={s.heroTitle}>Préinscriptions</Text>
              <Text style={s.heroSub}>
                Création interne, scan, carte PNPE, prise en charge conseiller, conversion et lecture des pièces dans
                une visionneuse intégrée.
              </Text>
            </View>
          </View>

          <Pressable style={s.heroBtn} onPress={() => setShowForm(p => !p)}>
            <Ionicons name={showForm ? 'chevron-up-outline' : 'add-circle-outline'} size={16} color="#fff" />
            <Text style={s.heroBtnText}>{showForm ? 'Masquer' : 'Nouvelle préinscription interne'}</Text>
          </Pressable>

          <View style={s.kpiRow}>
            {[
              { label: 'Dossiers', value: stats.total, color: '#fff' },
              { label: 'À traiter', value: stats.pending, color: '#FCD34D' },
              { label: 'Avancés', value: stats.advanced, color: '#67E8F9' },
              { label: 'Convertis', value: stats.converted, color: '#86EFAC' },
              { label: 'Cartes PNPE', value: stats.cards, color: '#C4B5FD' },
            ].map(k => (
              <View key={k.label} style={s.kpi}>
                <Text style={[s.kpiVal, { color: k.color }]}>{k.value}</Text>
                <Text style={s.kpiLabel}>{k.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {!!successMsg && (
          <View style={s.feedbackOk}>
            <Ionicons name="checkmark-circle" size={18} color="#047857" />
            <Text style={s.feedbackOkText}>{successMsg}</Text>
          </View>
        )}

        {!!errorMsg && (
          <View style={s.feedbackErr}>
            <Ionicons name="alert-circle" size={18} color="#B91C1C" />
            <Text style={s.feedbackErrText}>{errorMsg}</Text>
          </View>
        )}

        <SectionCard title="Journal de diagnostic" subtitle="Logs d'exécution en temps réel.">
          <View style={s.debugBar}>
            <Pressable style={s.debugToggle} onPress={() => setShowDebug(p => !p)}>
              <Ionicons name={showDebug ? 'chevron-up-outline' : 'chevron-down-outline'} size={15} color="#1D4ED8" />
              <Text style={s.debugToggleText}>{showDebug ? 'Masquer' : 'Afficher'} les logs</Text>
            </Pressable>

            <Pressable style={s.debugClear} onPress={() => setLogs([])}>
              <Ionicons name="trash-outline" size={15} color="#B91C1C" />
              <Text style={s.debugClearText}>Vider</Text>
            </Pressable>
          </View>

          {showDebug && (
            <View style={s.debugPanel}>
              {logs.length === 0 ? (
                <Text style={s.debugEmpty}>Aucun log.</Text>
              ) : (
                logs.map(l => (
                  <View key={l.id} style={s.logItem}>
                    <View style={s.logTop}>
                      <Text
                        style={[
                          s.logLevel,
                          l.level === 'ERROR' ? s.logErr : l.level === 'WARN' ? s.logWarn : s.logInfo,
                        ]}
                      >
                        {l.level}
                      </Text>
                      <Text style={s.logAction}>{l.action}</Text>
                      <Text style={s.logTime}>{l.time}</Text>
                    </View>
                    <Text style={s.logMsg}>{l.message}</Text>
                    {l.data && <Text style={s.logData}>{l.data}</Text>}
                  </View>
                ))
              )}
            </View>
          )}
        </SectionCard>

        <SectionCard
          title={isCounselor ? 'Agent connecté' : 'Conseiller responsable'}
          subtitle={
            isCounselor
              ? "Actions conseiller liées à l'agent connecté."
              : 'Sélectionnez le conseiller pour la transmission.'
          }
        >
          <View style={s.agentGrid}>
            {[
              { label: 'Agent / Conseiller', value: activeCounselorLabel },
              { label: 'Agence', value: session?.agencyName || session?.agency?.name || 'Non renseignée' },
              { label: 'Rôle', value: session?.role || 'Non renseigné' },
            ].map(c => (
              <View key={c.label} style={s.agentCard}>
                <Text style={s.agentLabel}>{c.label}</Text>
                <Text style={s.agentValue}>{c.value}</Text>
              </View>
            ))}
          </View>

          {isCounselor ? (
            <View style={s.lockedBox}>
              <Ionicons name="lock-closed-outline" size={15} color="#1D4ED8" />
              <Text style={s.lockedText}>
                Vous apparaissez comme agent traitant après prise en charge effective du dossier.
              </Text>
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {counselors.map(c => {
                const active = c.id === selectedCounselorId;

                return (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      clearFeedback();
                      setSelectedCounselorId(c.id);
                    }}
                    style={[s.chip, active && s.chipActive]}
                  >
                    <View style={[s.chipAvatar, active && s.chipAvatarActive]}>
                      <Text style={[s.chipAvatarText, active && s.chipAvatarTextActive]}>
                        {(counselorName(c)[0] || 'C').toUpperCase()}
                      </Text>
                    </View>
                    <Text style={[s.chipText, active && s.chipTextActive]}>{counselorName(c)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </SectionCard>

        {showForm && (
          <SectionCard title="Nouvelle préinscription interne" subtitle="Saisie assistée avec pièces jointes à la création.">
            <View style={s.formGrid}>
              {[
                { label: 'Prénom *', key: 'firstName', placeholder: 'Prénom' },
                { label: 'Nom *', key: 'lastName', placeholder: 'Nom' },
                { label: 'Téléphone', key: 'phone', placeholder: '+241...' },
                { label: 'Email', key: 'email', placeholder: 'email@exemple.com', lower: true },
              ].map(f => (
                <View key={f.key} style={s.field}>
                  <Text style={s.fieldLabel}>{f.label}</Text>
                  <TextInput
                    style={s.input}
                    value={(internalForm as any)[f.key] || ''}
                    onChangeText={v => setInternalForm(p => ({ ...p, [f.key]: v }))}
                    placeholder={f.placeholder}
                    placeholderTextColor="#94A3B8"
                    autoCapitalize={f.lower ? 'none' : 'words'}
                  />
                </View>
              ))}

              {[
                {
                  label: 'Ville *',
                  key: 'city',
                  options: GABON_CITIES.map(v => ({ value: v, label: v })),
                  placeholder: 'Sélectionner une ville',
                },
                {
                  label: "Niveau d'étude",
                  key: 'educationLevel',
                  options: EDUCATION_LEVELS.map(v => ({ value: v, label: v })),
                  placeholder: 'Sélectionner un niveau',
                },
                {
                  label: 'Compétence principale',
                  key: 'primarySkill',
                  options: SKILLS_LIST.map(v => ({ value: v, label: v })),
                  placeholder: 'Choisir un domaine',
                },
              ].map(f => (
                <View key={f.key} style={s.field}>
                  <Text style={s.fieldLabel}>{f.label}</Text>
                  <View style={s.pickerWrap}>
                    <Picker
                      selectedValue={(internalForm as any)[f.key] || ''}
                      onValueChange={v => setInternalForm(p => ({ ...p, [f.key]: v }))}
                    >
                      <Picker.Item label={f.placeholder} value="" />
                      {f.options.map(o => (
                        <Picker.Item key={o.value} label={o.label} value={o.value} />
                      ))}
                    </Picker>
                  </View>
                </View>
              ))}
            </View>

            <View style={[s.field, { marginTop: 8 }]}>
              <Text style={s.fieldLabel}>Résumé du projet professionnel</Text>
              <TextInput
                style={[s.input, s.textarea]}
                value={internalForm.projectSummary || ''}
                onChangeText={v => setInternalForm(p => ({ ...p, projectSummary: v }))}
                placeholder="Profil, besoins, objectifs..."
                placeholderTextColor="#94A3B8"
                multiline
              />
            </View>

            <View style={s.filesHeader}>
              <View>
                <Text style={s.filesSectionTitle}>Pièces à joindre</Text>
                <Text style={s.filesSectionSub}>Ajoutées automatiquement après création du dossier.</Text>
              </View>

              <Pressable style={s.btnSecondary} onPress={addPendingFiles}>
                <Ionicons name="cloud-upload-outline" size={15} color="#1D4ED8" />
                <Text style={s.btnSecondaryText}>Ajouter</Text>
              </Pressable>
            </View>

            {pendingFiles.length === 0 ? (
              <View style={s.emptyFiles}>
                <Ionicons name="document-outline" size={16} color="#94A3B8" />
                <Text style={s.emptyFilesText}>Aucune pièce sélectionnée.</Text>
              </View>
            ) : (
              <View style={s.filesTable}>
                <View style={s.filesHeaderRow}>
                  {['Fichier', 'Type', 'Face', 'Numéro', ''].map(h => (
                    <Text
                      key={h}
                      style={[s.filesTh, h === 'Fichier' ? s.colFile : h === '' ? s.colAction : s.colMeta]}
                    >
                      {h}
                    </Text>
                  ))}
                </View>

                {pendingFiles.map(f => (
                  <View key={f.localId} style={s.filesRow}>
                    <Text style={[s.filesTd, s.colFile]} numberOfLines={1}>
                      {f.asset.name}
                    </Text>

                    <View style={s.colMeta}>
                      <View style={s.inlinePicker}>
                        <Picker
                          selectedValue={f.documentType}
                          onValueChange={v =>
                            updatePendingFile(f.localId, {
                              documentType: v,
                              side: defaultSide(v),
                            })
                          }
                        >
                          {DOCUMENT_TYPES.map(o => (
                            <Picker.Item key={o.value} label={o.label} value={o.value} />
                          ))}
                        </Picker>
                      </View>
                    </View>

                    <View style={s.colMeta}>
                      <View style={s.inlinePicker}>
                        <Picker selectedValue={f.side} onValueChange={v => updatePendingFile(f.localId, { side: v })}>
                          {DOCUMENT_SIDES.map(o => (
                            <Picker.Item key={o.value} label={o.label} value={o.value} />
                          ))}
                        </Picker>
                      </View>
                    </View>

                    <TextInput
                      style={[s.inlineInput, s.colMeta]}
                      value={f.documentNumber}
                      onChangeText={v => updatePendingFile(f.localId, { documentNumber: v })}
                    />

                    <Pressable
                      style={[s.btnRemove, s.colAction]}
                      onPress={() => setPendingFiles(p => p.filter(x => x.localId !== f.localId))}
                    >
                      <Ionicons name="trash-outline" size={14} color="#B91C1C" />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}

            <View style={s.formActions}>
              <Pressable onPress={handleCreateInternal} disabled={creatingForm} style={[s.btnPrimary, creatingForm && s.btnDisabled]}>
                {creatingForm ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="checkmark-circle-outline" size={16} color="#fff" />
                )}
                <Text style={s.btnPrimaryText}>Créer la préinscription</Text>
              </Pressable>

              <Pressable
                style={s.btnGhost}
                onPress={() => {
                  setShowForm(false);
                  setInternalForm(BLANK_FORM);
                  setPendingFiles([]);
                }}
              >
                <Text style={s.btnGhostText}>Annuler</Text>
              </Pressable>
            </View>
          </SectionCard>
        )}

        <SectionCard title="Filtrage" subtitle="Recherche et filtrage par statut.">
          <View style={s.searchBox}>
            <Ionicons name="search-outline" size={16} color="#94A3B8" />
            <TextInput
              style={s.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Nom, numéro, ville, email, téléphone, agence, conseiller..."
              placeholderTextColor="#94A3B8"
            />
            {search.length > 0 && (
              <Pressable onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={16} color="#94A3B8" />
              </Pressable>
            )}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {ALL_STATUSES.map(status => {
                const active = filterStatus === status;
                const meta =
                  status === 'ALL'
                    ? { label: 'Tous', text: colors.royal, bg: '#EEF4FF', border: '#BFDBFE' }
                    : statusMeta(status);

                return (
                  <Pressable
                    key={status}
                    onPress={() => setFilterStatus(status)}
                    style={[s.chip2, { borderColor: meta.border }, active && { backgroundColor: meta.bg }]}
                  >
                    <Text style={[s.chip2Text, active && { color: meta.text }]}>{meta.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </SectionCard>

        <SectionCard
          title="Dossiers"
          subtitle={`${filtered.length} dossier${filtered.length > 1 ? 's' : ''} affiché${filtered.length > 1 ? 's' : ''}`}
        >
          {loading ? (
            <View style={s.loader}>
              <ActivityIndicator size="large" color={colors.royal} />
              <Text style={s.loaderText}>Chargement...</Text>
            </View>
          ) : filtered.length === 0 ? (
            <ListEmpty title="Aucune préinscription" />
          ) : (
            <View style={s.tableShell}>
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View style={{ minWidth: 1220 }}>
                  <View style={s.tableHead}>
                    {['#', 'N° Dossier', 'Nom complet', 'Ville', 'Canal', 'Statut', 'Agence', 'Carte PNPE', 'Actions'].map(
                      h => (
                        <Text
                          key={h}
                          style={[
                            s.th,
                            h === '#'
                              ? s.cIdx
                              : h === 'N° Dossier'
                                ? s.cReq
                                : h === 'Nom complet'
                                  ? s.cName
                                  : h === 'Ville'
                                    ? s.cCity
                                    : h === 'Canal'
                                      ? s.cChan
                                      : h === 'Statut'
                                        ? s.cStatus
                                        : h === 'Agence'
                                          ? s.cAgency
                                          : h === 'Carte PNPE'
                                            ? s.cCard
                                            : s.cActions,
                          ]}
                        >
                          {h}
                        </Text>
                      )
                    )}
                  </View>

                  {filtered.map((item, idx) => {
                    const meta = statusMeta(item.status);
                    const docs = docsByPreReg[item.id] || [];
                    const summary = summaryByPreReg[item.id] || buildDocSummary([]);
                    const isExpanded = expandedId === item.id;

                    return (
                      <View key={item.id}>
                        <View style={[s.tableRow, idx % 2 === 1 && s.tableRowAlt]}>
                          <Text style={[s.td, s.cIdx]}>{idx + 1}</Text>
                          <Text style={[s.td, s.cReq]}>{item.requestNumber}</Text>
                          <Text style={[s.td, s.cName]}>
                            {item.firstName} {item.lastName}
                          </Text>
                          <Text style={[s.td, s.cCity]}>{item.city || '—'}</Text>
                          <Text style={[s.td, s.cChan]}>{channelLabel(item.registrationChannel)}</Text>

                          <View style={[s.cStatus, s.tdCenter]}>
                            <View style={[s.badge, { backgroundColor: meta.bg, borderColor: meta.border }]}>
                              <Text style={[s.badgeText, { color: meta.text }]}>{meta.label}</Text>
                            </View>
                          </View>

                          <Text style={[s.td, s.cAgency]} numberOfLines={2}>
                            {agencyLabel(item, session)}
                          </Text>

                          <View style={[s.cCard, s.tdCenter]}>
                            {item.pnpeCard?.cardNumber ? (
                              <Pressable style={s.cardBtn} onPress={() => openCard(item)}>
                                <Ionicons name="card-outline" size={13} color="#fff" />
                                <Text style={s.cardBtnText}>Voir</Text>
                              </Pressable>
                            ) : (
                              <Text style={s.tdMuted}>—</Text>
                            )}
                          </View>

                          <View style={[s.cActions, s.tdCenter, { flexDirection: 'row', gap: 6 }]}>
                            <Pressable style={s.btnAction} onPress={() => setActionMenu({ visible: true, item })}>
                              <Ionicons name="ellipsis-vertical" size={13} color="#fff" />
                              <Text style={s.btnActionText}>Actions</Text>
                            </Pressable>

                            <Pressable style={s.btnActionGhost} onPress={() => toggleDocs(item)}>
                              <Ionicons
                                name={isExpanded ? 'chevron-up-outline' : 'chevron-down-outline'}
                                size={13}
                                color="#334155"
                              />
                            </Pressable>
                          </View>
                        </View>

                        {isExpanded && (
                          <View style={s.expandRow}>
                            {docsLoadingFor === item.id && (
                              <View style={s.inlineLoad}>
                                <ActivityIndicator size="small" color={colors.royal} />
                                <Text style={s.inlineLoadText}>Chargement...</Text>
                              </View>
                            )}

                            <View style={s.infoGrid}>
                              {[
                                {
                                  title: scanPresentation(item).title,
                                  value: scanPresentation(item).value,
                                  sub: scanPresentation(item).sub,
                                  highlight: scanPresentation(item).success,
                                },
                                {
                                  title: counselorPresentation(item).title,
                                  value: counselorPresentation(item).value,
                                  sub: counselorPresentation(item).sub,
                                  highlight: false,
                                },
                                {
                                  title: 'Complétude documentaire',
                                  value: `${summary.providedRequired}/${summary.totalRequired} groupes`,
                                  sub:
                                    summary.missingRequired > 0
                                      ? `${summary.missingRequired} groupe(s) manquant(s)`
                                      : 'Dossier complet',
                                  highlight: summary.missingRequired === 0,
                                },
                                {
                                  title: 'Pièces chargées',
                                  value: String(docs.length),
                                  sub: 'Documents liés à ce dossier',
                                  highlight: false,
                                },
                              ].map(card => (
                                <View key={card.title} style={s.infoCard}>
                                  <Text style={s.infoCardLabel}>{card.title}</Text>
                                  <Text style={[s.infoCardValue, card.highlight && s.textSuccess]}>{card.value}</Text>
                                  <Text style={s.infoCardSub}>{card.sub}</Text>
                                </View>
                              ))}
                            </View>

                            <View style={s.docsPanel}>
                              <View style={s.docsPanelHead}>
                                <View>
                                  <Text style={s.docsPanelTitle}>Lecteur des pièces du dossier</Text>
                                  <Text style={s.docsPanelSub}>
                                    Ouverture en pop-up avec aperçu intégré quand le type le permet.
                                  </Text>
                                </View>

                                <Pressable style={s.docsReloadBtn} onPress={() => loadDocs(item.id)}>
                                  <Ionicons name="refresh-outline" size={15} color="#1D4ED8" />
                                  <Text style={s.docsReloadText}>Actualiser</Text>
                                </Pressable>
                              </View>

                              {docs.length === 0 ? (
                                <View style={s.docsEmpty}>
                                  <Ionicons name="folder-open-outline" size={18} color="#94A3B8" />
                                  <Text style={s.docsEmptyText}>Aucune pièce n’est encore rattachée à ce dossier.</Text>
                                </View>
                              ) : (
                                <View style={s.docsList}>
                                  {docs.map(doc => {
                                    const kind = getDocumentKind(doc);
                                    const previewable = isPreviewableDocument(doc);

                                    return (
                                      <View key={doc.id || uid()} style={s.docCard}>
                                        <View style={s.docCardTop}>
                                          <View style={s.docIconBox}>
                                            <Ionicons name={getDocumentIcon(doc) as any} size={20} color="#1D4ED8" />
                                          </View>

                                          <View style={{ flex: 1 }}>
                                            <Text style={s.docTitle} numberOfLines={1}>
                                              {doc.label || doc.originalFilename || `Document #${doc.id}`}
                                            </Text>
                                            <Text style={s.docSub} numberOfLines={1}>
                                              {documentTypeLabel(doc.documentType)} • {documentSideLabel(doc.documentSide)} •{' '}
                                              {kind.toUpperCase()}
                                            </Text>
                                          </View>

                                          <View style={[s.docBadge, previewable ? s.docBadgeOk : s.docBadgeNeutral]}>
                                            <Text
                                              style={[
                                                s.docBadgeText,
                                                previewable ? s.docBadgeTextOk : s.docBadgeTextNeutral,
                                              ]}
                                            >
                                              {previewable
                                                ? ['word', 'spreadsheet', 'slides'].includes(kind)
                                                  ? 'Lecture web'
                                                  : 'Prévisualisable'
                                                : 'Fichier'}
                                            </Text>
                                          </View>
                                        </View>

                                        <View style={s.docMetaRow}>
                                          <View style={s.docMetaItem}>
                                            <Text style={s.docMetaLabel}>Fichier</Text>
                                            <Text style={s.docMetaValue} numberOfLines={1}>
                                              {doc.originalFilename || '—'}
                                            </Text>
                                          </View>

                                          <View style={s.docMetaItem}>
                                            <Text style={s.docMetaLabel}>N° document</Text>
                                            <Text style={s.docMetaValue} numberOfLines={1}>
                                              {doc.documentNumber || '—'}
                                            </Text>
                                          </View>

                                          <View style={s.docMetaItem}>
                                            <Text style={s.docMetaLabel}>Ajouté le</Text>
                                            <Text style={s.docMetaValue} numberOfLines={1}>
                                              {formatDT((doc as any).createdAt || (doc as any).uploadedAt)}
                                            </Text>
                                          </View>
                                        </View>

                                        <View style={s.docActions}>
                                          <Pressable style={s.docBtnPrimary} onPress={() => openDocumentInViewer(item, doc)}>
                                            <Ionicons name="eye-outline" size={15} color="#fff" />
                                            <Text style={s.docBtnPrimaryText}>Lire</Text>
                                          </Pressable>

                                          <Pressable style={s.docBtnSecondary} onPress={() => handleOpenExternally(doc)}>
                                            <Ionicons name="open-outline" size={15} color="#1D4ED8" />
                                            <Text style={s.docBtnSecondaryText}>Ouvrir</Text>
                                          </Pressable>

                                          <Pressable style={s.docBtnGhost} onPress={() => handleDownloadDocument(doc)}>
                                            <Ionicons name="download-outline" size={15} color="#334155" />
                                            <Text style={s.docBtnGhostText}>Télécharger</Text>
                                          </Pressable>
                                        </View>
                                      </View>
                                    );
                                  })}
                                </View>
                              )}
                            </View>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          )}
        </SectionCard>
      </ScrollView>

      <Modal visible={!!uploadModal} transparent animationType="fade" onRequestClose={() => setUploadModal(null)}>
        <View style={s.backdrop}>
          <View style={s.modalCard}>
            <View style={s.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={s.modalTitle}>Ajouter un document</Text>
                {uploadModal && (
                  <Text style={s.modalSub}>
                    {uploadModal.firstName} {uploadModal.lastName} — {uploadModal.requestNumber}
                  </Text>
                )}
              </View>

              <Pressable style={s.modalClose} onPress={() => setUploadModal(null)}>
                <Ionicons name="close-outline" size={20} color="#0F172A" />
              </Pressable>
            </View>

            {[
              {
                label: 'Type de document',
                key: 'documentType',
                options: DOCUMENT_TYPES,
                onChange: (v: string) => setUploadState(p => ({ ...p, documentType: v, side: defaultSide(v) })),
              },
              {
                label: 'Face du document',
                key: 'side',
                options: DOCUMENT_SIDES,
                onChange: (v: string) => setUploadState(p => ({ ...p, side: v })),
              },
            ].map(f => (
              <View key={f.key} style={s.field}>
                <Text style={s.fieldLabel}>{f.label}</Text>
                <View style={s.pickerWrap}>
                  <Picker selectedValue={(uploadState as any)[f.key]} onValueChange={f.onChange}>
                    {f.options.map(o => (
                      <Picker.Item key={o.value} label={o.label} value={o.value} />
                    ))}
                  </Picker>
                </View>
              </View>
            ))}

            <View style={s.field}>
              <Text style={s.fieldLabel}>Libellé</Text>
              <TextInput
                style={s.input}
                value={uploadState.label}
                onChangeText={v => setUploadState(p => ({ ...p, label: v }))}
                placeholder="Ex : CV actualisé"
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={s.field}>
              <Text style={s.fieldLabel}>Numéro document</Text>
              <TextInput
                style={s.input}
                value={uploadState.documentNumber}
                onChangeText={v => setUploadState(p => ({ ...p, documentNumber: v }))}
                placeholderTextColor="#94A3B8"
              />
            </View>

            <View style={s.modalFooter}>
              <PrimaryButton label="Annuler" onPress={() => setUploadModal(null)} variant="outline" />
              <PrimaryButton
                label={uploadModal && uploadingId === uploadModal.id ? 'Envoi...' : 'Choisir et envoyer'}
                onPress={pickAndUpload}
                loading={!!(uploadModal && uploadingId === uploadModal.id)}
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={actionMenu.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setActionMenu({ visible: false, item: null })}
      >
        <View style={s.backdrop}>
          <View style={[s.modalCard, { maxWidth: 460 }]}>
            <View style={s.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={s.modalTitle}>Actions du dossier</Text>
                {actionMenu.item && (
                  <Text style={s.modalSub}>
                    {actionMenu.item.firstName} {actionMenu.item.lastName} — {actionMenu.item.requestNumber}
                  </Text>
                )}
              </View>

              <Pressable style={s.modalClose} onPress={() => setActionMenu({ visible: false, item: null })}>
                <Ionicons name="close-outline" size={20} color="#0F172A" />
              </Pressable>
            </View>

            {actionMenu.item && (
              <View style={s.contextBox}>
                <View style={s.contextRow}>
                  <Ionicons name="business-outline" size={14} color="#1D4ED8" />
                  <Text style={s.contextText}>{agencyLabel(actionMenu.item, session)}</Text>
                </View>
                <View style={s.contextRow}>
                  <Ionicons name="person-outline" size={14} color="#1D4ED8" />
                  <Text style={s.contextText}>{counselorPresentation(actionMenu.item).value}</Text>
                </View>
              </View>
            )}

            <View style={{ gap: 8 }}>
              {(actionMenu.item ? getActions(actionMenu.item) : []).map(action => (
                <Pressable
                  key={action.key}
                  disabled={action.disabled || loadingId === actionMenu.item?.id}
                  onPress={action.onPress}
                  style={[s.menuItem, (action.disabled || loadingId === actionMenu.item?.id) && s.btnDisabled]}
                >
                  <View style={s.menuIconWrap}>
                    <Ionicons
                      name={action.icon as any}
                      size={18}
                      color={action.disabled ? '#CBD5E1' : '#1D4ED8'}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[s.menuItemLabel, action.disabled && { color: '#CBD5E1' }]}>{action.label}</Text>
                    <Text style={[s.menuItemSub, action.disabled && { color: '#E2E8F0' }]}>{action.sub}</Text>
                  </View>

                  {loadingId === actionMenu.item?.id && <ActivityIndicator size="small" color={colors.royal} />}
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={cardViewer.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setCardViewer({ visible: false, item: null })}
      >
        <View style={s.backdrop}>
          <View style={[s.modalCard, { maxWidth: 960 }]}>
            <View style={s.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={s.modalTitle}>Carte d'identité PNPE</Text>
                {cardViewer.item && (
                  <Text style={s.modalSub}>
                    {cardViewer.item.firstName} {cardViewer.item.lastName}
                  </Text>
                )}
              </View>

              <Pressable style={s.modalClose} onPress={() => setCardViewer({ visible: false, item: null })}>
                <Ionicons name="close-outline" size={20} color="#0F172A" />
              </Pressable>
            </View>

            {cardViewer.item && (
              <>
                <View style={s.pnpeCard}>
                  <View style={s.pnpeTop}>
                    <View>
                      <Text style={s.pnpeEyebrow}>République Gabonaise • PNPE</Text>
                      <Text style={s.pnpeTitle}>Carte d'identité PNPE</Text>
                      <Text style={s.pnpeSub}>Carte professionnelle demandeur d'emploi</Text>
                    </View>
                    <View style={s.pnpeBadge}>
                      <Text style={s.pnpeBadgeText}>{cardViewer.item.pnpeCard?.status || 'ACTIVE'}</Text>
                    </View>
                  </View>

                  <View style={s.pnpeBody}>
                    <View style={s.pnpeInfo}>
                      {[
                        {
                          label: 'Nom complet',
                          value: `${cardViewer.item.firstName} ${cardViewer.item.lastName}`,
                          large: true,
                        },
                        { label: 'N° Dossier', value: cardViewer.item.requestNumber || '—' },
                        { label: 'Carte PNPE', value: cardViewer.item.pnpeCard?.cardNumber || '—' },
                        { label: 'Agence', value: agencyLabel(cardViewer.item, session) },
                        { label: 'Ville', value: cardViewer.item.city || 'Non renseignée' },
                        { label: 'Téléphone', value: cardViewer.item.phone || '—' },
                      ].map(f => (
                        <View key={f.label} style={s.pnpeField}>
                          <Text style={s.pnpeFieldLabel}>{f.label}</Text>
                          <Text style={[s.pnpeFieldValue, f.large && s.pnpeFieldValueLg]}>{f.value}</Text>
                        </View>
                      ))}
                    </View>

                    <View style={s.pnpeQrWrap}>
                      {cardViewer.item.pnpeCard?.qrCodeBase64 ? (
                        <Image source={{ uri: cardViewer.item.pnpeCard.qrCodeBase64 }} style={s.pnpeQr} resizeMode="contain" />
                      ) : (
                        <View style={s.pnpeQrEmpty}>
                          <Ionicons name="qr-code-outline" size={40} color="#475569" />
                          <Text style={s.pnpeQrEmptyText}>QR code indisponible</Text>
                        </View>
                      )}
                    </View>
                  </View>

                  <View style={s.pnpeFooter}>
                    {[
                      { label: 'Transmission scan', value: formatDT(cardViewer.item.documentsVerifiedAt) },
                      { label: 'Agent scan', value: cardViewer.item.documentsVerifiedByName || 'PNPE' },
                    ].map(f => (
                      <View key={f.label} style={s.pnpeFooterBox}>
                        <Text style={s.pnpeFooterLabel}>{f.label}</Text>
                        <Text style={s.pnpeFooterValue}>{f.value}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                <View style={s.modalFooter}>
                  <PrimaryButton label="Fermer" onPress={() => setCardViewer({ visible: false, item: null })} variant="outline" />
                  {Platform.OS === 'web' && <PrimaryButton label="Imprimer la carte" onPress={printCard} />}
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={documentViewer.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setDocumentViewer({ visible: false, item: null, document: null })}
      >
        <View style={s.backdrop}>
          <View style={[s.modalCard, s.viewerModalCard]}>
            <View style={s.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={s.modalTitle}>Lecteur de document</Text>
                {documentViewer.item && documentViewer.document && (
                  <Text style={s.modalSub}>
                    {documentViewer.item.requestNumber} •{' '}
                    {documentViewer.document.label ||
                      documentViewer.document.originalFilename ||
                      `Document #${documentViewer.document.id}`}
                  </Text>
                )}
              </View>

              <Pressable
                style={s.modalClose}
                onPress={() => setDocumentViewer({ visible: false, item: null, document: null })}
              >
                <Ionicons name="close-outline" size={20} color="#0F172A" />
              </Pressable>
            </View>

            {documentViewerLoading ? (
              <View style={s.viewerLoader}>
                <ActivityIndicator size="large" color={colors.royal} />
                <Text style={s.viewerLoaderText}>Préparation de la lecture du document...</Text>
              </View>
            ) : documentViewer.document ? (
              <>
                <View style={s.viewerMetaGrid}>
                  {[
                    { label: 'Type', value: documentTypeLabel(documentViewer.document.documentType) },
                    { label: 'Face', value: documentSideLabel(documentViewer.document.documentSide) },
                    { label: 'Nom fichier', value: documentViewer.document.originalFilename || '—' },
                    { label: 'Numéro', value: documentViewer.document.documentNumber || '—' },
                  ].map(meta => (
                    <View key={meta.label} style={s.viewerMetaCard}>
                      <Text style={s.viewerMetaLabel}>{meta.label}</Text>
                      <Text style={s.viewerMetaValue} numberOfLines={2}>
                        {meta.value}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={s.viewerSurface}>
                  {currentDocumentKind === 'image' && (currentDocumentPreviewUrl || currentDocumentDownloadUrl) ? (
                    <Image
                      source={{ uri: currentDocumentPreviewUrl || currentDocumentDownloadUrl }}
                      style={s.viewerImage}
                      resizeMode="contain"
                    />
                  ) : currentDocumentKind === 'video' &&
                    Platform.OS === 'web' &&
                    (currentDocumentPreviewUrl || currentDocumentDownloadUrl) ? (
                    <WebVideoFrame uri={currentDocumentPreviewUrl || currentDocumentDownloadUrl} />
                  ) : ['word', 'spreadsheet', 'slides'].includes(currentDocumentKind) &&
                    Platform.OS === 'web' &&
                    currentDocumentOfficeViewerUrl ? (
                    <WebOfficeFrame
                      uri={currentDocumentOfficeViewerUrl}
                      title={documentViewer.document.originalFilename || 'Document Office'}
                    />
                  ) : currentDocumentPreviewable && Platform.OS === 'web' && currentDocumentPreferredViewerUrl ? (
                    <WebPreviewFrame
                      uri={currentDocumentPreferredViewerUrl}
                      title={documentViewer.document.originalFilename || 'Document'}
                    />
                  ) : (
                    <View style={s.viewerFallback}>
                      <Ionicons name="document-text-outline" size={54} color="#1D4ED8" />
                      <Text style={s.viewerFallbackTitle}>Aperçu intégré non disponible ici</Text>
                      <Text style={s.viewerFallbackText}>
                        Ce document reste accessible via les boutons d’ouverture ou de téléchargement.
                      </Text>
                    </View>
                  )}
                </View>

                <View style={s.viewerActionBar}>
                  <Pressable style={s.docBtnSecondary} onPress={() => handleOpenExternally(documentViewer.document!)}>
                    <Ionicons name="open-outline" size={15} color="#1D4ED8" />
                    <Text style={s.docBtnSecondaryText}>Ouvrir</Text>
                  </Pressable>

                  <Pressable style={s.docBtnGhost} onPress={() => handleDownloadDocument(documentViewer.document!)}>
                    <Ionicons name="download-outline" size={15} color="#334155" />
                    <Text style={s.docBtnGhostText}>Télécharger</Text>
                  </Pressable>

                  <PrimaryButton
                    label="Fermer"
                    onPress={() => setDocumentViewer({ visible: false, item: null, document: null })}
                  />
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 16, paddingBottom: 32 },

  hero: {
    borderRadius: 24,
    backgroundColor: '#0D1B3E',
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
    ...shadows.card,
  },
  heroTop: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  heroIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEyebrow: {
    color: '#93C5FD',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '900', marginBottom: 6 },
  heroSub: { color: '#94A3B8', fontSize: 13, lineHeight: 20, fontWeight: '600' },
  heroBtn: {
    marginTop: 16,
    alignSelf: 'flex-start',
    minHeight: 42,
    borderRadius: 999,
    backgroundColor: '#1D4ED8',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  heroBtnText: { color: '#fff', fontWeight: '900', fontSize: 12 },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  kpi: {
    flex: 1,
    minWidth: 120,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  kpiVal: { fontSize: 24, fontWeight: '900' },
  kpiLabel: { color: '#94A3B8', fontSize: 11, fontWeight: '700', marginTop: 4 },

  feedbackOk: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  feedbackOkText: { flex: 1, color: '#047857', fontWeight: '800' },
  feedbackErr: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  feedbackErrText: { flex: 1, color: '#B91C1C', fontWeight: '800' },

  debugBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  debugToggle: {
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#EEF4FF',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  debugToggleText: { color: '#1D4ED8', fontWeight: '900', fontSize: 12 },
  debugClear: {
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  debugClearText: { color: '#B91C1C', fontWeight: '900', fontSize: 12 },
  debugPanel: {
    marginTop: 12,
    borderRadius: 14,
    backgroundColor: '#0D1B3E',
    padding: 12,
    gap: 8,
  },
  debugEmpty: { color: '#64748B', fontWeight: '700' },
  logItem: {
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 10,
  },
  logTop: { flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 4, flexWrap: 'wrap' },
  logLevel: {
    fontWeight: '900',
    fontSize: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  logInfo: { color: '#0F766E', backgroundColor: '#CCFBF1' },
  logWarn: { color: '#B45309', backgroundColor: '#FEF3C7' },
  logErr: { color: '#B91C1C', backgroundColor: '#FEE2E2' },
  logAction: { color: '#fff', fontWeight: '900', fontSize: 12 },
  logTime: { color: '#94A3B8', fontWeight: '700', fontSize: 11 },
  logMsg: { color: '#fff', fontWeight: '700', marginBottom: 4 },
  logData: {
    color: '#93C5FD',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 11,
  },

  agentGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  agentCard: {
    flex: 1,
    minWidth: 140,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    padding: 12,
  },
  agentLabel: {
    color: '#64748B',
    fontWeight: '800',
    fontSize: 10,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  agentValue: { color: '#0F172A', fontWeight: '900', fontSize: 13 },
  lockedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#EEF4FF',
    padding: 10,
  },
  lockedText: { flex: 1, color: '#1D4ED8', fontWeight: '700', fontSize: 12 },

  chip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chipActive: { borderColor: '#1D4ED8', backgroundColor: '#EEF4FF' },
  chipAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipAvatarActive: { backgroundColor: '#1D4ED8' },
  chipAvatarText: { color: '#334155', fontWeight: '900', fontSize: 11 },
  chipAvatarTextActive: { color: '#fff' },
  chipText: { color: '#334155', fontWeight: '700', fontSize: 12 },
  chipTextActive: { color: '#1D4ED8' },

  chip2: {
    minHeight: 34,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip2Text: { color: '#475569', fontWeight: '800', fontSize: 11 },

  formGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  field: { flex: 1, minWidth: 250 },
  fieldLabel: { color: '#334155', fontWeight: '800', fontSize: 12, marginBottom: 6 },
  input: {
    minHeight: 46,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    color: '#0F172A',
    fontSize: 14,
  },
  textarea: { minHeight: 100, textAlignVertical: 'top', paddingTop: 12 },
  pickerWrap: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    overflow: 'hidden',
    backgroundColor: '#fff',
    justifyContent: 'center',
  },

  filesHeader: {
    marginTop: 14,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  filesSectionTitle: { color: '#0F172A', fontWeight: '900', fontSize: 15 },
  filesSectionSub: { color: '#64748B', fontWeight: '600', fontSize: 12, marginTop: 2 },

  emptyFiles: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  emptyFilesText: { color: '#94A3B8', fontWeight: '700' },

  filesTable: { borderRadius: 14, borderWidth: 1, borderColor: '#D9E2EE', overflow: 'hidden' },
  filesHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#D9E2EE',
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  filesRow: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
    alignItems: 'center',
  },
  filesTh: { color: '#334155', fontWeight: '900', fontSize: 10, textTransform: 'uppercase' },
  filesTd: { color: '#0F172A', fontWeight: '700', fontSize: 12 },
  colFile: { flex: 2 },
  colMeta: { flex: 1.2 },
  colAction: { width: 40, alignItems: 'center' },

  inlinePicker: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  inlineInput: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#fff',
    paddingHorizontal: 10,
    color: '#0F172A',
    fontSize: 12,
  },
  btnRemove: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },

  formActions: { marginTop: 16, flexDirection: 'row', gap: 10, flexWrap: 'wrap' },

  btnPrimary: {
    minHeight: 44,
    borderRadius: 999,
    backgroundColor: '#1D4ED8',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'center',
  },
  btnPrimaryText: { color: '#fff', fontWeight: '900', fontSize: 13 },
  btnSecondary: {
    minHeight: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#EEF4FF',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btnSecondaryText: { color: '#1D4ED8', fontWeight: '900', fontSize: 12 },
  btnGhost: {
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  btnGhostText: { color: '#475569', fontWeight: '800', fontSize: 13 },
  btnDisabled: { opacity: 0.45 },

  searchBox: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, color: '#0F172A', fontSize: 14 },

  loader: { paddingVertical: 32, alignItems: 'center', gap: 12 },
  loaderText: { color: '#64748B', fontWeight: '700' },

  tableShell: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#D9E2EE',
    backgroundColor: '#fff',
  },
  tableHead: {
    flexDirection: 'row',
    backgroundColor: '#0D1B3E',
    minHeight: 48,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  tableRow: {
    flexDirection: 'row',
    minHeight: 58,
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
    backgroundColor: '#fff',
  },
  tableRowAlt: { backgroundColor: '#FAFBFF' },
  th: { color: '#93C5FD', fontWeight: '900', fontSize: 10, textTransform: 'uppercase' },
  td: { color: '#0F172A', fontWeight: '700', fontSize: 12 },
  tdCenter: { justifyContent: 'center', alignItems: 'flex-start' },
  tdMuted: { color: '#94A3B8', fontWeight: '600', fontSize: 12 },

  cIdx: { width: 40 },
  cReq: { width: 140 },
  cName: { width: 180 },
  cCity: { width: 110 },
  cChan: { width: 110 },
  cStatus: { width: 160 },
  cAgency: { width: 180 },
  cCard: { width: 100 },
  cActions: { width: 180 },

  badge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  badgeText: { fontWeight: '900', fontSize: 10 },

  cardBtn: {
    minHeight: 30,
    borderRadius: 999,
    backgroundColor: '#0D1B3E',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  cardBtnText: { color: '#fff', fontWeight: '900', fontSize: 11 },
  btnAction: {
    minHeight: 30,
    borderRadius: 999,
    backgroundColor: '#1D4ED8',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  btnActionText: { color: '#fff', fontWeight: '900', fontSize: 11 },
  btnActionGhost: {
    width: 30,
    height: 30,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },

  expandRow: {
    borderTopWidth: 1,
    borderTopColor: '#D9E2EE',
    backgroundColor: '#F8FAFC',
    padding: 14,
    gap: 14,
  },
  inlineLoad: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inlineLoadText: { color: '#64748B', fontWeight: '700', fontSize: 12 },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  infoCard: {
    flex: 1,
    minWidth: 200,
    borderRadius: 14,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D9E2EE',
    padding: 14,
  },
  infoCardLabel: {
    color: '#64748B',
    fontWeight: '800',
    fontSize: 10,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  infoCardValue: { color: '#0F172A', fontWeight: '900', fontSize: 15 },
  infoCardSub: { marginTop: 6, color: '#64748B', fontWeight: '600', fontSize: 12 },
  textSuccess: { color: '#047857' },

  docsPanel: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D9E2EE',
    backgroundColor: '#FFFFFF',
    padding: 14,
    gap: 12,
  },
  docsPanelHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  docsPanelTitle: { color: '#0F172A', fontWeight: '900', fontSize: 16 },
  docsPanelSub: { color: '#64748B', fontWeight: '600', fontSize: 12, marginTop: 2 },
  docsReloadBtn: {
    minHeight: 36,
    borderRadius: 999,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#EEF4FF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  docsReloadText: { color: '#1D4ED8', fontWeight: '900', fontSize: 12 },
  docsEmpty: {
    minHeight: 70,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  docsEmptyText: {
    color: '#64748B',
    fontWeight: '700',
    fontSize: 12,
    textAlign: 'center',
  },
  docsList: { gap: 12 },

  docCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D9E2EE',
    backgroundColor: '#FCFDFF',
    padding: 14,
    gap: 12,
  },
  docCardTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  docIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#EEF4FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docTitle: { color: '#0F172A', fontWeight: '900', fontSize: 14 },
  docSub: { color: '#64748B', fontWeight: '700', fontSize: 12, marginTop: 2 },
  docBadge: {
    minHeight: 28,
    borderRadius: 999,
    paddingHorizontal: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docBadgeOk: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  docBadgeNeutral: { backgroundColor: '#F8FAFC', borderColor: '#CBD5E1' },
  docBadgeText: { fontWeight: '900', fontSize: 10 },
  docBadgeTextOk: { color: '#047857' },
  docBadgeTextNeutral: { color: '#475569' },

  docMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  docMetaItem: {
    flex: 1,
    minWidth: 160,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    padding: 10,
  },
  docMetaLabel: {
    color: '#64748B',
    fontWeight: '800',
    fontSize: 10,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  docMetaValue: { color: '#0F172A', fontWeight: '800', fontSize: 12 },

  docActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  docBtnPrimary: {
    minHeight: 38,
    borderRadius: 999,
    backgroundColor: '#1D4ED8',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  docBtnPrimaryText: { color: '#fff', fontWeight: '900', fontSize: 12 },
  docBtnSecondary: {
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#EEF4FF',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  docBtnSecondaryText: { color: '#1D4ED8', fontWeight: '900', fontSize: 12 },
  docBtnGhost: {
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  docBtnGhostText: { color: '#334155', fontWeight: '900', fontSize: 12 },

  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.48)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 760,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
    ...shadows.card,
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 14,
  },
  modalTitle: { color: '#0F172A', fontWeight: '900', fontSize: 18 },
  modalSub: { color: '#64748B', fontWeight: '700', fontSize: 12, marginTop: 4 },
  modalClose: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalFooter: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    flexWrap: 'wrap',
  },

  contextBox: {
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginBottom: 12,
    gap: 8,
  },
  contextRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  contextText: { color: '#334155', fontWeight: '700', fontSize: 12 },

  menuItem: {
    minHeight: 64,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EEF4FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemLabel: { color: '#0F172A', fontWeight: '900', fontSize: 14 },
  menuItemSub: { color: '#64748B', fontWeight: '600', fontSize: 12, marginTop: 2 },

  pnpeCard: {
    borderRadius: 24,
    backgroundColor: '#0D1B3E',
    borderWidth: 1,
    borderColor: '#1E293B',
    padding: 20,
    overflow: 'hidden',
  },
  pnpeTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start' },
  pnpeEyebrow: {
    color: '#93C5FD',
    fontWeight: '800',
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 1.4,
    marginBottom: 6,
  },
  pnpeTitle: { color: '#fff', fontWeight: '900', fontSize: 24 },
  pnpeSub: { color: '#BFDBFE', fontWeight: '700', fontSize: 12, marginTop: 4 },
  pnpeBadge: {
    minHeight: 34,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(134,239,172,0.5)',
    backgroundColor: 'rgba(134,239,172,0.15)',
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pnpeBadgeText: { color: '#86EFAC', fontWeight: '900', fontSize: 12 },

  pnpeBody: { marginTop: 18, flexDirection: 'row', flexWrap: 'wrap', gap: 18, alignItems: 'center' },
  pnpeInfo: { flex: 1, minWidth: 280, flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  pnpeField: {
    minWidth: 160,
    flex: 1,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 12,
  },
  pnpeFieldLabel: {
    color: '#93C5FD',
    fontWeight: '800',
    fontSize: 10,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  pnpeFieldValue: { color: '#fff', fontWeight: '800', fontSize: 13 },
  pnpeFieldValueLg: { fontSize: 16 },
  pnpeQrWrap: { width: 200, alignItems: 'center', justifyContent: 'center' },
  pnpeQr: { width: 180, height: 180, borderRadius: 18, backgroundColor: '#fff', padding: 10 },
  pnpeQrEmpty: {
    width: 180,
    height: 180,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pnpeQrEmptyText: { color: '#64748B', fontWeight: '700', fontSize: 12, textAlign: 'center' },

  pnpeFooter: { marginTop: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pnpeFooterBox: {
    flex: 1,
    minWidth: 180,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 12,
  },
  pnpeFooterLabel: {
    color: '#93C5FD',
    fontWeight: '800',
    fontSize: 10,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  pnpeFooterValue: { color: '#fff', fontWeight: '800', fontSize: 13 },

  viewerModalCard: {
    width: '96%',
    maxWidth: 1240,
    maxHeight: '92%',
  },
  viewerLoader: {
    minHeight: 420,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  viewerLoaderText: { color: '#64748B', fontWeight: '700', fontSize: 13 },
  viewerMetaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  viewerMetaCard: {
    flex: 1,
    minWidth: 180,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    padding: 12,
  },
  viewerMetaLabel: {
    color: '#64748B',
    fontWeight: '800',
    fontSize: 10,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  viewerMetaValue: { color: '#0F172A', fontWeight: '900', fontSize: 13 },

  viewerSurface: {
    minHeight: 520,
    height: Platform.OS === 'web' ? ('70vh' as any) : 520,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D9E2EE',
    backgroundColor: '#F8FAFC',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  viewerFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  viewerFallbackTitle: {
    marginTop: 12,
    color: '#0F172A',
    fontWeight: '900',
    fontSize: 18,
    textAlign: 'center',
  },
  viewerFallbackText: {
    marginTop: 8,
    color: '#64748B',
    fontWeight: '600',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 560,
  },
  viewerActionBar: {
    marginTop: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'flex-end',
  },
});