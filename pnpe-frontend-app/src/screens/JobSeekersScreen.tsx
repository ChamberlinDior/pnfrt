import React, { useCallback, useMemo, useRef, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import {
  ActivityIndicator,
  Image,
  Linking,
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
import PrimaryButton from '@/components/PrimaryButton';
import SectionCard from '@/components/SectionCard';
import ListEmpty from '@/components/ListEmpty';
import { useAuth } from '@/context/AuthContext';

import {
  fetchDocuments,
  openDocument,
  uploadDocument,
  buildDocumentPreviewUrl,
  buildDocumentDownloadUrl,
  buildOfficeViewerUrl,
  getPreferredDocumentViewerUrl,
  getDocumentKind,
  isPreviewableDocument,
} from '@/api/documents';

import {
  createCounselorAction,
  fetchCounselorHistory,
  fetchCounselorPerformance,
} from '@/api/counselors';

import {
  fetchJobSeekerById,
  fetchJobSeekers,
  searchJobSeekers,
} from '@/api/jobSeekers';

import {
  fetchAgencies,
  fetchCounselors,
} from '@/api/references';

import {
  Agency,
  CounselorActionResponse,
  CounselorPerformanceResponse,
  CounselorReference,
  DocumentResponse,
  JobSeekerResponse,
} from '@/types';

type TabKey = 'overview' | 'documents' | 'history' | 'actions';
type DocViewer = { visible: boolean; doc: DocumentResponse | null };
type CardViewer = { visible: boolean; item: JobSeekerResponse | null };
type UploadState = {
  documentType: string;
  side: string;
  label: string;
  documentNumber: string;
};

type DocCountMap = Record<number, number>;

const STATUS_CFG: Record<
  string,
  { label: string; text: string; bg: string; border: string; dot: string }
> = {
  PRE_REGISTERED: { label: 'Préinscrit', text: '#1D4ED8', bg: '#EFF6FF', border: '#BFDBFE', dot: '#3B82F6' },
  PENDING_VALIDATION: { label: 'Validation en attente', text: '#92400E', bg: '#FFFBEB', border: '#FDE68A', dot: '#F59E0B' },
  ACTIVE: { label: 'Actif', text: '#065F46', bg: '#ECFDF5', border: '#A7F3D0', dot: '#10B981' },
  ACTION_PLAN_DEFINED: { label: "Plan d'action défini", text: '#6D28D9', bg: '#F5F3FF', border: '#DDD6FE', dot: '#8B5CF6' },
  IN_PROCESS: { label: 'En accompagnement', text: '#1E40AF', bg: '#EFF6FF', border: '#BFDBFE', dot: '#3B82F6' },
  TRAINING_ORIENTED: { label: 'Orienté formation', text: '#6D28D9', bg: '#F5F3FF', border: '#DDD6FE', dot: '#8B5CF6' },
  TRAINING_IN_PROGRESS: { label: 'Formation en cours', text: '#4338CA', bg: '#EEF2FF', border: '#C7D2FE', dot: '#6366F1' },
  INSERTED_PENDING_CONFIRMATION: { label: 'Insertion à confirmer', text: '#B45309', bg: '#FFF7ED', border: '#FED7AA', dot: '#F97316' },
  INSERTED_CONFIRMED: { label: 'Insertion confirmée', text: '#047857', bg: '#F0FDF4', border: '#86EFAC', dot: '#22C55E' },
  INACTIVE: { label: 'Inactif', text: '#475569', bg: '#F8FAFC', border: '#E2E8F0', dot: '#94A3B8' },
  SUSPENDED: { label: 'Suspendu', text: '#991B1B', bg: '#FEF2F2', border: '#FECACA', dot: '#EF4444' },
  CLOSED: { label: 'Clôturé', text: '#334155', bg: '#F1F5F9', border: '#CBD5E1', dot: '#64748B' },
  RADIATED: { label: 'Radié', text: '#991B1B', bg: '#FEF2F2', border: '#FECACA', dot: '#EF4444' },
};

const DOC_TYPES = [
  { value: 'CV', label: 'CV', icon: 'document-text-outline' },
  { value: 'COVER_LETTER', label: 'Lettre de motivation', icon: 'mail-outline' },
  { value: 'CNI', label: "Carte nationale d'identité", icon: 'card-outline' },
  { value: 'CNIE', label: 'CNI électronique', icon: 'card-outline' },
  { value: 'PASSPORT', label: 'Passeport', icon: 'airplane-outline' },
  { value: 'CARTE_DE_SEJOUR', label: 'Carte de séjour', icon: 'card-outline' },
  { value: 'PERMIS_DE_CONDUIRE', label: 'Permis de conduire', icon: 'car-outline' },
  { value: 'ATTESTATION_NIP', label: 'Attestation NIP', icon: 'shield-checkmark-outline' },
  { value: 'NIF', label: 'NIF', icon: 'receipt-outline' },
  { value: 'ACTE_DE_NAISSANCE', label: 'Acte de naissance', icon: 'people-outline' },
  { value: 'DIPLOME', label: 'Diplôme', icon: 'school-outline' },
  { value: 'CERTIFICAT', label: 'Certificat', icon: 'ribbon-outline' },
  { value: 'ATTESTATION', label: 'Attestation', icon: 'checkmark-circle-outline' },
  { value: 'PHOTO_IDENTITE', label: "Photo d'identité", icon: 'camera-outline' },
  { value: 'JUSTIFICATIF_DOMICILE', label: 'Justificatif de domicile', icon: 'home-outline' },
  { value: 'AUTRE', label: 'Autre document', icon: 'attach-outline' },
];

const DOC_SIDES = [
  { value: 'RECTO', label: 'Recto' },
  { value: 'VERSO', label: 'Verso' },
  { value: 'RECTO_VERSO', label: 'Recto / Verso' },
  { value: 'FULL', label: 'Document complet' },
  { value: 'NOT_APPLICABLE', label: 'Non applicable' },
];

const ACTION_TYPES = [
  { value: 'WELCOME_ORIENTATION', label: 'Orientation accueil' },
  { value: 'PRE_REGISTRATION_REVIEW', label: 'Revue de préinscription' },
  { value: 'DOCUMENT_VERIFICATION', label: 'Vérification documentaire' },
  { value: 'PROJECT_STABILIZATION', label: 'Stabilisation du projet' },
  { value: 'VALIDATION', label: 'Validation' },
  { value: 'ACTION_PLAN_CREATED', label: "Plan d'action créé" },
  { value: 'FOLLOW_UP_CALL', label: 'Appel de suivi' },
  { value: 'INTERVIEW_PROPOSAL', label: "Proposition d'entretien" },
  { value: 'INTERVIEW_FEEDBACK', label: 'Retour entretien' },
  { value: 'TRAINING_ORIENTATION', label: 'Orientation formation' },
  { value: 'STATUS_CHANGE', label: 'Changement de statut' },
  { value: 'NOTE', label: 'Note' },
  { value: 'ESCALATION', label: 'Escalade' },
];

const TABS: { key: TabKey; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'overview', label: 'Synthèse', icon: 'analytics-outline' },
  { key: 'documents', label: 'Documents', icon: 'documents-outline' },
  { key: 'history', label: 'Historique', icon: 'time-outline' },
  { key: 'actions', label: 'Action', icon: 'create-outline' },
];

const normalizeError = (e: any): string => {
  if (!e) return 'Erreur inconnue.';
  if (typeof e === 'string') return e;
  if (e?.response?.data?.message) return e.response.data.message;
  if (e?.response?.data?.error) return e.response.data.error;
  if (typeof e?.response?.data === 'string') return e.response.data;
  if (e?.message) return e.message;
  return "Impossible de terminer l'opération.";
};

const norm = <T,>(r: any): T[] =>
  Array.isArray(r) ? r : Array.isArray(r?.content) ? r.content : Array.isArray(r?.data) ? r.data : [];

const sMeta = (s?: string) =>
  STATUS_CFG[(s || '').toUpperCase()] ?? {
    label: s || 'Inconnu',
    text: '#475569',
    bg: '#F8FAFC',
    border: '#E2E8F0',
    dot: '#94A3B8',
  };

const fmtDT = (v?: string | null) => {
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

const buildDocNumber = (t: string, i: number) =>
  `${(t || 'AUTRE').replace(/[^A-Z]/g, '').slice(0, 6) || 'AUTRE'}-${new Date().getFullYear()}-${String(i + 1).padStart(3, '0')}`;

const docTypeLabel = (v?: string) => DOC_TYPES.find(d => d.value === v)?.label || v || 'Document';
const docTypeIcon = (v?: string) => DOC_TYPES.find(d => d.value === v)?.icon || 'document-outline';
const actionTypeLabel = (v?: string) => ACTION_TYPES.find(a => a.value === v)?.label || v || 'Action';
const fmtSize = (b?: number) => !b ? '—' : b < 1024 ? `${b} o` : b < 1048576 ? `${(b / 1024).toFixed(1)} Ko` : `${(b / 1048576).toFixed(1)} Mo`;
const docSideLabel = (v?: string) => DOC_SIDES.find(d => d.value === v)?.label || v || '—';

const docKindMeta = (doc: DocumentResponse) => {
  const k = getDocumentKind(doc);
  if (k === 'image') return { icon: 'image-outline', bg: '#EEF4FF', fg: '#3B82F6' };
  if (k === 'pdf') return { icon: 'document-text-outline', bg: '#FEF2F2', fg: '#EF4444' };
  if (k === 'video') return { icon: 'videocam-outline', bg: '#F0FDF4', fg: '#10B981' };
  if (k === 'word') return { icon: 'document-outline', bg: '#EFF6FF', fg: '#3B82F6' };
  if (k === 'spreadsheet') return { icon: 'grid-outline', bg: '#F0FDF4', fg: '#10B981' };
  if (k === 'slides') return { icon: 'easel-outline', bg: '#FEF3C7', fg: '#D97706' };
  return { icon: 'attach-outline', bg: '#F8FAFC', fg: '#64748B' };
};

const scoreItem = (item: JobSeekerResponse) => {
  let s = 0;
  const st = (item.status || '').toUpperCase();
  if (st === 'ACTIVE') s += 5;
  if (st === 'IN_PROCESS') s += 4;
  if (st === 'ACTION_PLAN_DEFINED') s += 4;
  if (['TRAINING_ORIENTED', 'TRAINING_IN_PROGRESS'].includes(st)) s += 3;
  if (['INSERTED_PENDING_CONFIRMATION', 'INSERTED_CONFIRMED'].includes(st)) s += 2;
  if (item.assignedAgentName) s += 2;
  if (item.primarySkill) s += 1;
  if (item.agencyName) s += 1;
  s -= Math.min(item.noShowCount ?? 0, 3);
  return s;
};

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

export default function JobSeekersScreen({ navigation }: any) {
  const { session } = useAuth();
  const printRef = useRef<Window | null>(null);

  const [items, setItems] = useState<JobSeekerResponse[]>([]);
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [counselors, setCounselors] = useState<CounselorReference[]>([]);
  const [selected, setSelected] = useState<JobSeekerResponse | null>(null);
  const [documents, setDocuments] = useState<DocumentResponse[]>([]);
  const [history, setHistory] = useState<CounselorActionResponse[]>([]);
  const [performance, setPerformance] = useState<CounselorPerformanceResponse | null>(null);
  const [docCounts, setDocCounts] = useState<DocCountMap>({});

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [creatingAction, setCreatingAction] = useState(false);
  const [openingDocId, setOpeningDocId] = useState<number | null>(null);
  const [loadingDocCounts, setLoadingDocCounts] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [docViewer, setDocViewer] = useState<DocViewer>({ visible: false, doc: null });
  const [cardViewer, setCardViewer] = useState<CardViewer>({ visible: false, item: null });

  const [keyword, setKeyword] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterAgency, setFilterAgency] = useState('ALL');
  const [filterCounselor, setFilterCounselor] = useState('ALL');

  const [uploadState, setUploadState] = useState<UploadState>({
    documentType: 'CV',
    side: 'FULL',
    label: '',
    documentNumber: buildDocNumber('CV', 0),
  });

  const [actionType, setActionType] = useState('NOTE');
  const [actionSummary, setActionSummary] = useState('');
  const [actionDetails, setActionDetails] = useState('');
  const [actionNextDate, setActionNextDate] = useState('');

  const [okMsg, setOkMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const clearFeedback = () => {
    setOkMsg('');
    setErrMsg('');
  };

  const loadDocumentCounts = useCallback(async (rows: JobSeekerResponse[]) => {
    if (!rows.length) {
      setDocCounts({});
      return;
    }

    setLoadingDocCounts(true);

    try {
      const results = await Promise.allSettled(
        rows.map(item =>
          fetchDocuments('JOB_SEEKER', item.id).then(res => ({
            id: item.id,
            count: norm<DocumentResponse>(res).length,
          }))
        )
      );

      const counts: DocCountMap = {};
      results.forEach((result, index) => {
        const id = rows[index].id;
        counts[id] = result.status === 'fulfilled' ? result.value.count : 0;
      });

      setDocCounts(counts);
    } finally {
      setLoadingDocCounts(false);
    }
  }, []);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    clearFeedback();

    try {
      const [seekers, agList, cList] = await Promise.allSettled([
        keyword.trim() ? searchJobSeekers(keyword.trim()) : fetchJobSeekers(),
        fetchAgencies(),
        fetchCounselors(),
      ]);

      const loadedItems = seekers.status === 'fulfilled' ? norm<JobSeekerResponse>(seekers.value) : [];
      if (seekers.status === 'fulfilled') setItems(loadedItems);
      if (agList.status === 'fulfilled') setAgencies(norm<Agency>(agList.value));
      if (cList.status === 'fulfilled') setCounselors(norm<CounselorReference>(cList.value));

      await loadDocumentCounts(loadedItems);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [keyword, loadDocumentCounts]);

  useFocusEffect(useCallback(() => {
    loadAll();
  }, [loadAll]));

  const onRefresh = () => {
    setRefreshing(true);
    loadAll(true);
  };

  const openDetails = useCallback(async (id: number) => {
    clearFeedback();
    setActiveTab('overview');
    setDetailLoading(true);

    try {
      const [detailRes, docsRes, histRes] = await Promise.allSettled([
        fetchJobSeekerById(id),
        fetchDocuments('JOB_SEEKER', id),
        fetchCounselorHistory(id),
      ]);

      const detail = detailRes.status === 'fulfilled' ? detailRes.value : null;
      const loadedDocs = docsRes.status === 'fulfilled' ? norm<DocumentResponse>(docsRes.value) : [];
      const loadedHistory = histRes.status === 'fulfilled' ? norm<CounselorActionResponse>(histRes.value) : [];

      setSelected(detail);
      setDocuments(loadedDocs);
      setHistory(loadedHistory);
      setDocCounts(prev => ({ ...prev, [id]: loadedDocs.length }));

      setUploadState({
        documentType: 'CV',
        side: 'FULL',
        label: detail ? `${detail.firstName} ${detail.lastName}` : '',
        documentNumber: buildDocNumber('CV', loadedDocs.length),
      });

      if (detail?.assignedAgentName) {
        const match = counselors.find(
          c => (c.fullName || '').toLowerCase() === (detail.assignedAgentName || '').toLowerCase()
        );
        if (match?.id) {
          try {
            setPerformance(await fetchCounselorPerformance(match.id));
          } catch {
            setPerformance(null);
          }
        } else {
          setPerformance(null);
        }
      } else {
        setPerformance(null);
      }
    } catch (e) {
      setErrMsg(normalizeError(e));
      setSelected(null);
    } finally {
      setDetailLoading(false);
    }
  }, [counselors]);

  const handleOpenDocExternal = async (doc: DocumentResponse) => {
    setOpeningDocId(doc.id ?? null);
    try {
      await openDocument(doc);
    } catch (e) {
      setErrMsg(normalizeError(e));
    } finally {
      setOpeningDocId(null);
    }
  };

  const handleDownloadDoc = async (doc: DocumentResponse) => {
    const url = buildDocumentDownloadUrl(doc);
    if (!url) {
      setErrMsg("URL de téléchargement introuvable.");
      return;
    }

    if (Platform.OS === 'web') {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }

    if (await Linking.canOpenURL(url)) {
      await Linking.openURL(url);
    } else {
      setErrMsg("Impossible de télécharger ce document.");
    }
  };

  const handleUploadDocument = async () => {
    if (!selected?.id) return;
    clearFeedback();

    const result = await DocumentPicker.getDocumentAsync({
      multiple: false,
      copyToCacheDirectory: true,
      type: '*/*',
    });

    if (result.canceled) return;
    const asset = result.assets[0];

    setUploadingDoc(true);
    try {
      await uploadDocument(
        'job-seeker',
        selected.id,
        {
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType || 'application/octet-stream',
          file: (asset as any).file,
        },
        {
          documentType: uploadState.documentType,
          side: uploadState.side,
          label: uploadState.label?.trim() || asset.name,
          documentNumber: uploadState.documentNumber?.trim() || buildDocNumber(uploadState.documentType, documents.length),
        }
      );

      const refreshed = norm<DocumentResponse>(await fetchDocuments('JOB_SEEKER', selected.id));
      setDocuments(refreshed);
      setDocCounts(prev => ({ ...prev, [selected.id]: refreshed.length }));
      setOkMsg('Document ajouté avec succès au dossier.');
      setActiveTab('documents');
      setUploadState(p => ({
        ...p,
        documentNumber: buildDocNumber(p.documentType, refreshed.length),
      }));
    } catch (e) {
      setErrMsg(normalizeError(e));
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleCreateAction = async () => {
    if (!selected?.id) return;
    clearFeedback();

    if (!session?.agentProfileId) {
      setErrMsg("agentProfileId manquant dans la session.");
      return;
    }

    if (!actionSummary.trim()) {
      setErrMsg("Le résumé de l'action est obligatoire.");
      return;
    }

    setCreatingAction(true);
    try {
      await createCounselorAction({
        jobSeekerId: selected.id,
        counselorId: session.agentProfileId,
        actionType,
        summary: actionSummary.trim(),
        details: actionDetails.trim() || null,
        nextActionDate: actionNextDate.trim() || null,
      });

      const refreshed = norm<CounselorActionResponse>(await fetchCounselorHistory(selected.id));
      setHistory(refreshed);
      setOkMsg("Action conseiller enregistrée avec succès.");
      setActionType('NOTE');
      setActionSummary('');
      setActionDetails('');
      setActionNextDate('');
      setActiveTab('history');
    } catch (e) {
      setErrMsg(normalizeError(e));
    } finally {
      setCreatingAction(false);
    }
  };

  const openCard = (item: JobSeekerResponse) => {
    clearFeedback();
    if (!(item as any)?.pnpeCard?.cardNumber) {
      setErrMsg("Carte PNPE non disponible pour ce demandeur.");
      return;
    }
    setCardViewer({ visible: true, item });
  };

  const printCard = () => {
    if (Platform.OS !== 'web' || !cardViewer.item) return;

    const item = cardViewer.item;
    const pnpe = (item as any)?.pnpeCard;
    const agency = item.agencyName || session?.agencyName || session?.agency?.name || 'PNPE';
    const safeName = `${item.firstName} ${item.lastName}`.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const qrCode = pnpe?.qrCodeBase64 || '';

    const win = window.open('', '_blank', 'width=1200,height=800');
    if (!win) return;

    printRef.current = win;

    win.document.write(`<!doctype html><html><head>
      <meta charset="utf-8" />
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
          <div class="badge">${pnpe?.status || 'ACTIVE'}</div>
        </div>

        <div class="middle">
          <div class="info-grid">
            <div class="field"><div class="lbl">Nom complet</div><div class="val">${safeName}</div></div>
            <div class="field"><div class="lbl">N° Dossier</div><div class="val sm">${item.dossierNumber || '—'}</div></div>
            <div class="field"><div class="lbl">N° OPEN</div><div class="val sm">${item.openNumber || '—'}</div></div>
            <div class="field"><div class="lbl">Carte PNPE</div><div class="val sm">${pnpe?.cardNumber || '—'}</div></div>
            <div class="field"><div class="lbl">Agence</div><div class="val sm">${agency}</div></div>
            <div class="field"><div class="lbl">Ville</div><div class="val sm">${item.city || '—'}</div></div>
            <div class="field"><div class="lbl">Téléphone</div><div class="val sm">${item.phone || '—'}</div></div>
            <div class="field"><div class="lbl">Compétence</div><div class="val sm">${item.primarySkill || '—'}</div></div>
          </div>
          <div class="qr-wrap">${qrCode ? `<img src="${qrCode}" alt="QR PNPE" />` : ''}</div>
        </div>

        <div class="footer">
          <div class="footer-box"><div class="footer-lbl">Statut</div><div class="footer-val">${pnpe?.status || 'ACTIVE'}</div></div>
          <div class="footer-box"><div class="footer-lbl">Conseiller</div><div class="footer-val">${item.assignedAgentName || '—'}</div></div>
          <div class="footer-box"><div class="footer-lbl">PNPE</div><div class="footer-val">${pnpe?.cardNumber || '—'}</div></div>
        </div>
      </div>
      <script>setTimeout(()=>{window.focus();window.print();},400)</script>
    </body></html>`);
    win.document.close();
  };

  const filtered = useMemo(() => {
    return [...items]
      .filter(item => {
        const statusOk = filterStatus === 'ALL' || (item.status || '').toUpperCase() === filterStatus;
        const agencyOk = filterAgency === 'ALL' || (item.agencyName || '').toLowerCase() === filterAgency.toLowerCase();
        const counselorOk = filterCounselor === 'ALL' || (item.assignedAgentName || '').toLowerCase() === filterCounselor.toLowerCase();
        return statusOk && agencyOk && counselorOk;
      })
      .sort((a, b) => scoreItem(b) - scoreItem(a));
  }, [items, filterStatus, filterAgency, filterCounselor]);

  const stats = useMemo(() => ({
    total: items.length,
    active: items.filter(i => (i.status || '').toUpperCase() === 'ACTIVE').length,
    inProcess: items.filter(i => ['ACTION_PLAN_DEFINED', 'IN_PROCESS', 'TRAINING_ORIENTED', 'TRAINING_IN_PROGRESS'].includes((i.status || '').toUpperCase())).length,
    inserted: items.filter(i => ['INSERTED_PENDING_CONFIRMATION', 'INSERTED_CONFIRMED'].includes((i.status || '').toUpperCase())).length,
    suspended: items.filter(i => ['SUSPENDED', 'INACTIVE', 'RADIATED'].includes((i.status || '').toUpperCase())).length,
    selfRegistered: items.filter(i => !!i.selfRegistered).length,
    noCounselor: items.filter(i => !i.assignedAgentName).length,
    totalNoShow: items.reduce((s, i) => s + (i.noShowCount ?? 0), 0),
    cards: items.filter(i => !!(i as any)?.pnpeCard?.cardNumber).length,
    documents: Object.values(docCounts).reduce((sum, count) => sum + count, 0),
  }), [items, docCounts]);

  const agencyNames = useMemo(
    () => [...new Set([...items.map(i => i.agencyName).filter(Boolean), ...agencies.map(a => a.name).filter(Boolean)] as string[])].sort(),
    [items, agencies]
  );

  const counselorNames = useMemo(
    () => [...new Set([...items.map(i => i.assignedAgentName).filter(Boolean), ...counselors.map(c => c.fullName).filter(Boolean)] as string[])].sort(),
    [items, counselors]
  );

  const docStats = useMemo(() => ({
    total: documents.length,
    verified: documents.filter(d => !!d.verified).length,
    cvCount: documents.filter(d => (d.documentType || '').toUpperCase() === 'CV').length,
    idCount: documents.filter(d => ['CNI', 'CNIE', 'PASSPORT', 'CARTE_DE_SEJOUR', 'PERMIS_DE_CONDUIRE', 'NIF', 'ATTESTATION_NIP'].includes((d.documentType || '').toUpperCase())).length,
  }), [documents]);

  const selectedMeta = sMeta(selected?.status);

  const currentPreviewUrl = useMemo(
    () => docViewer.doc ? buildDocumentPreviewUrl(docViewer.doc) : '',
    [docViewer.doc]
  );

  const currentDownloadUrl = useMemo(
    () => docViewer.doc ? buildDocumentDownloadUrl(docViewer.doc) : '',
    [docViewer.doc]
  );

  const currentOfficeViewerUrl = useMemo(
    () => docViewer.doc ? buildOfficeViewerUrl(docViewer.doc) : '',
    [docViewer.doc]
  );

  const currentPreferredViewerUrl = useMemo(
    () => docViewer.doc ? getPreferredDocumentViewerUrl(docViewer.doc) : '',
    [docViewer.doc]
  );

  const currentDocKind = useMemo(
    () => docViewer.doc ? getDocumentKind(docViewer.doc) : 'file',
    [docViewer.doc]
  );

  const currentPreviewable = useMemo(
    () => docViewer.doc ? isPreviewableDocument(docViewer.doc) : false,
    [docViewer.doc]
  );

  return (
    <View style={s.root}>
      <AppHeader
        title="Demandeurs d'emploi"
        subtitle="Portefeuille national · Documents · Carte PNPE · Suivi"
        rightLabel="Menu"
        onRightPress={() => navigation.openDrawer()}
      />

      <ScrollView
        contentContainerStyle={s.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3B82F6" />}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.hero}>
          <View style={s.heroGlow} />
          <View style={s.heroRow}>
            <View style={s.heroIconRing}>
              <Ionicons name="people" size={24} color="#60A5FA" />
            </View>
            <View style={{ flex: 1 }}>
              <View style={s.pill}>
                <View style={s.pillDot} />
                <Text style={s.pillText}>PNPE — MODULE DEMANDEURS D'EMPLOI</Text>
              </View>
              <Text style={s.heroTitle}>Portefeuille national</Text>
              <Text style={s.heroSub}>
                Consultation premium · Documents · Carte PNPE · Suivi documentaire complet
              </Text>
            </View>
          </View>

          <View style={s.rolePills}>
            {[
              { icon: 'person-circle-outline' as const, value: session?.fullName || 'Utilisateur' },
              { icon: 'shield-outline' as const, value: session?.role || 'Rôle' },
              { icon: 'business-outline' as const, value: session?.agencyName || session?.agency?.name || 'Agence' },
            ].map(p => (
              <View key={p.value} style={s.rolePill}>
                <Ionicons name={p.icon} size={13} color="#0F172A" />
                <Text style={s.rolePillTxt}>{p.value}</Text>
              </View>
            ))}
          </View>

          <View style={s.kpiRow}>
            {[
              { label: 'Demandeurs', value: stats.total, color: '#fff', icon: 'people-outline' as const },
              { label: 'Actifs', value: stats.active, color: '#86EFAC', icon: 'pulse-outline' as const },
              { label: 'En parcours', value: stats.inProcess, color: '#67E8F9', icon: 'sync-outline' as const },
              { label: 'Insertion', value: stats.inserted, color: '#FCD34D', icon: 'briefcase-outline' as const },
              { label: 'Suspendus', value: stats.suspended, color: '#FCA5A5', icon: 'person-remove-outline' as const },
              { label: 'Cartes PNPE', value: stats.cards, color: '#C4B5FD', icon: 'card-outline' as const },
              { label: 'Documents', value: stats.documents, color: '#93C5FD', icon: 'documents-outline' as const },
            ].map(k => (
              <View key={k.label} style={s.kpi}>
                <Ionicons name={k.icon} size={16} color={k.color} />
                <Text style={[s.kpiVal, { color: k.color }]}>{k.value}</Text>
                <Text style={s.kpiLbl}>{k.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {!!okMsg && (
          <View style={s.fbOk}>
            <Ionicons name="checkmark-circle" size={18} color="#059669" />
            <Text style={s.fbOkTxt}>{okMsg}</Text>
            <Pressable onPress={() => setOkMsg('')}>
              <Ionicons name="close-circle-outline" size={16} color="#059669" />
            </Pressable>
          </View>
        )}

        {!!errMsg && (
          <View style={s.fbErr}>
            <Ionicons name="alert-circle" size={18} color="#DC2626" />
            <Text style={s.fbErrTxt}>{errMsg}</Text>
            <Pressable onPress={() => setErrMsg('')}>
              <Ionicons name="close-circle-outline" size={16} color="#DC2626" />
            </Pressable>
          </View>
        )}

        <SectionCard title="Filtrage métier" subtitle="Recherche multi-critères transversale.">
          <View style={s.searchBox}>
            <Ionicons name="search-outline" size={18} color="#94A3B8" />
            <TextInput
              style={s.searchInput}
              value={keyword}
              onChangeText={setKeyword}
              placeholder="Nom, prénom, N° dossier, OPEN, ville, compétence..."
              placeholderTextColor="#94A3B8"
              returnKeyType="search"
              onSubmitEditing={() => loadAll()}
            />
            {keyword.length > 0 && (
              <Pressable onPress={() => { setKeyword(''); loadAll(); }}>
                <Ionicons name="close-circle" size={18} color="#94A3B8" />
              </Pressable>
            )}
          </View>

          <View style={s.filterRow}>
            <View style={s.filterBlock}>
              <Text style={s.filterLbl}>Statut</Text>
              <View style={s.pickerWrap}>
                <Picker selectedValue={filterStatus} onValueChange={v => setFilterStatus(String(v))}>
                  <Picker.Item label="Tous les statuts" value="ALL" />
                  {Object.keys(STATUS_CFG).map(k => (
                    <Picker.Item key={k} label={STATUS_CFG[k].label} value={k} />
                  ))}
                </Picker>
              </View>
            </View>

            <View style={s.filterBlock}>
              <Text style={s.filterLbl}>Agence</Text>
              <View style={s.pickerWrap}>
                <Picker selectedValue={filterAgency} onValueChange={v => setFilterAgency(String(v))}>
                  <Picker.Item label="Toutes les agences" value="ALL" />
                  {agencyNames.map(n => <Picker.Item key={n} label={n} value={n} />)}
                </Picker>
              </View>
            </View>

            <View style={s.filterBlock}>
              <Text style={s.filterLbl}>Conseiller</Text>
              <View style={s.pickerWrap}>
                <Picker selectedValue={filterCounselor} onValueChange={v => setFilterCounselor(String(v))}>
                  <Picker.Item label="Tous les conseillers" value="ALL" />
                  {counselorNames.map(n => <Picker.Item key={n} label={n} value={n} />)}
                </Picker>
              </View>
            </View>
          </View>

          <View style={s.filterActions}>
            <PrimaryButton label="Rechercher" onPress={() => loadAll()} loading={loading} />
            <PrimaryButton
              label="Réinitialiser"
              variant="outline"
              onPress={() => {
                setKeyword('');
                setFilterStatus('ALL');
                setFilterAgency('ALL');
                setFilterCounselor('ALL');
                loadAll(true);
              }}
            />
          </View>
        </SectionCard>

        <SectionCard
          title="Tableau des demandeurs"
          subtitle={`${filtered.length} dossier${filtered.length > 1 ? 's' : ''} · Sans conseiller : ${stats.noCounselor} · No-show total : ${stats.totalNoShow}`}
        >
          {loading ? (
            <View style={s.loader}>
              <ActivityIndicator size="large" color="#3B82F6" />
              <Text style={s.loaderTxt}>Chargement du portefeuille...</Text>
            </View>
          ) : filtered.length === 0 ? (
            <ListEmpty
              title="Aucun demandeur trouvé"
              message="Modifiez les filtres ou lancez une nouvelle recherche."
            />
          ) : (
            <View style={s.tableShell}>
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View style={{ minWidth: 1460 }}>
                  <View style={s.tHead}>
                    {['#', 'Demandeur', 'N° Dossier', 'Ville', 'Compétence', 'Agence', 'Conseiller', 'Documents', 'No-show', 'Statut', 'Carte PNPE', 'Actions'].map((h, i) => (
                      <Text key={h} style={[s.th, [s.cIdx, s.cName, s.cDossier, s.cCity, s.cSkill, s.cAgency, s.cCounselor, s.cDocuments, s.cNoShow, s.cStatus, s.cCard, s.cActions][i]]}>
                        {h}
                      </Text>
                    ))}
                  </View>

                  {filtered.map((item, idx) => {
                    const meta = sMeta(item.status);
                    const hasCard = !!(item as any)?.pnpeCard?.cardNumber;
                    const docCount = docCounts[item.id] ?? 0;

                    return (
                      <Pressable
                        key={item.id}
                        style={[s.tRow, idx % 2 === 1 && s.tRowAlt]}
                        onPress={() => openDetails(item.id)}
                      >
                        <Text style={[s.td, s.cIdx, { color: '#94A3B8' }]}>{idx + 1}</Text>

                        <View style={s.cName}>
                          <View style={s.avatarCell}>
                            <View style={s.avatar}>
                              <Text style={s.avatarTxt}>
                                {`${item.firstName?.[0] || ''}${item.lastName?.[0] || ''}`.toUpperCase() || 'DE'}
                              </Text>
                            </View>
                            <View>
                              <Text style={s.cellName}>{item.firstName} {item.lastName}</Text>
                              <Text style={s.cellSub}>{item.selfRegistered ? '↗ Auto-inscrit' : '✓ Assisté'}</Text>
                            </View>
                          </View>
                        </View>

                        <View style={s.cDossier}>
                          <Text style={[s.td, { color: '#1D4ED8', fontWeight: '900' }]}>{item.dossierNumber || '—'}</Text>
                          {item.openNumber ? <Text style={s.cellSub}>{item.openNumber}</Text> : null}
                        </View>

                        <Text style={[s.td, s.cCity]}>{item.city || '—'}</Text>
                        <Text style={[s.td, s.cSkill, { fontSize: 11 }]}>{item.primarySkill || '—'}</Text>
                        <Text style={[s.td, s.cAgency, { fontSize: 11 }]} numberOfLines={2}>{item.agencyName || '—'}</Text>
                        <Text style={[s.td, s.cCounselor, { fontSize: 11 }]} numberOfLines={2}>{item.assignedAgentName || '—'}</Text>

                        <View style={[s.cDocuments, { justifyContent: 'center' }]}>
                          <View style={docCount > 0 ? s.docCountBadge : s.docCountBadgeEmpty}>
                            <Ionicons name="documents-outline" size={12} color={docCount > 0 ? '#1D4ED8' : '#94A3B8'} />
                            <Text style={docCount > 0 ? s.docCountText : s.docCountTextEmpty}>
                              {loadingDocCounts && docCounts[item.id] == null ? '...' : docCount}
                            </Text>
                          </View>
                        </View>

                        <View style={[s.cNoShow, { justifyContent: 'center' }]}>
                          <View style={(item.noShowCount ?? 0) > 0 ? s.noShowBadge : s.cleanBadge}>
                            <Text style={(item.noShowCount ?? 0) > 0 ? s.noShowTxt : s.cleanTxt}>{item.noShowCount ?? 0}</Text>
                          </View>
                        </View>

                        <View style={[s.cStatus, { justifyContent: 'center' }]}>
                          <View style={[s.badge, { backgroundColor: meta.bg, borderColor: meta.border }]}>
                            <View style={[s.badgeDot, { backgroundColor: meta.dot }]} />
                            <Text style={[s.badgeTxt, { color: meta.text }]}>{meta.label}</Text>
                          </View>
                        </View>

                        <View style={[s.cCard, { justifyContent: 'center' }]}>
                          {hasCard ? (
                            <Pressable
                              style={s.cardBtn}
                              onPress={e => {
                                e.stopPropagation?.();
                                openCard(item);
                              }}
                            >
                              <Ionicons name="card-outline" size={13} color="#fff" />
                              <Text style={s.cardBtnTxt}>Carte</Text>
                            </Pressable>
                          ) : (
                            <Text style={s.noCard}>—</Text>
                          )}
                        </View>

                        <View style={[s.cActions, { justifyContent: 'center' }]}>
                          <Pressable style={s.btnOpen} onPress={() => openDetails(item.id)}>
                            <Ionicons name="folder-open-outline" size={13} color="#fff" />
                            <Text style={s.btnOpenTxt}>Dossier</Text>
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

      <Modal visible={!!selected} animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={s.root}>
          <AppHeader
            title={selected ? `${selected.firstName} ${selected.lastName}` : 'Dossier demandeur'}
            subtitle={selected?.dossierNumber || ''}
            rightLabel="Fermer"
            onRightPress={() => setSelected(null)}
          />

          <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
            {detailLoading || !selected ? (
              <View style={s.loader}>
                <ActivityIndicator size="large" color="#3B82F6" />
                <Text style={s.loaderTxt}>Chargement du dossier...</Text>
              </View>
            ) : (
              <>
                {!!okMsg && (
                  <View style={s.fbOk}>
                    <Ionicons name="checkmark-circle" size={18} color="#059669" />
                    <Text style={s.fbOkTxt}>{okMsg}</Text>
                  </View>
                )}

                {!!errMsg && (
                  <View style={s.fbErr}>
                    <Ionicons name="alert-circle" size={18} color="#DC2626" />
                    <Text style={s.fbErrTxt}>{errMsg}</Text>
                  </View>
                )}

                <View style={s.detailHero}>
                  <View style={s.detailHeroGlow} />
                  <View style={s.detailTop}>
                    <View style={s.detailAvatar}>
                      <Text style={s.detailAvatarTxt}>
                        {`${selected.firstName?.[0] || ''}${selected.lastName?.[0] || ''}`.toUpperCase() || 'DE'}
                      </Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={s.detailName}>{selected.firstName} {selected.lastName}</Text>
                      <Text style={s.detailMeta}>
                        {selected.dossierNumber} {selected.openNumber ? `· ${selected.openNumber}` : ''}
                      </Text>
                      <Text style={s.detailMeta}>{selected.city || '—'} · {selected.phone || '—'}</Text>
                      {selected.email ? <Text style={s.detailMeta}>{selected.email}</Text> : null}
                    </View>

                    <View style={[s.badge, { backgroundColor: selectedMeta.bg, borderColor: selectedMeta.border }]}>
                      <View style={[s.badgeDot, { backgroundColor: selectedMeta.dot }]} />
                      <Text style={[s.badgeTxt, { color: selectedMeta.text }]}>{selectedMeta.label}</Text>
                    </View>
                  </View>

                  <View style={s.detailFacts}>
                    {[
                      { label: 'Agence', value: selected.agencyName || '—', icon: 'business-outline' as const },
                      { label: 'Conseiller', value: selected.assignedAgentName || '—', icon: 'person-outline' as const },
                      { label: 'No-show', value: String(selected.noShowCount ?? 0), icon: 'alert-circle-outline' as const },
                      { label: 'Canal', value: selected.selfRegistered ? 'Auto-inscription' : 'Assistée', icon: 'git-network-outline' as const },
                      { label: 'Compétence', value: selected.primarySkill || '—', icon: 'construct-outline' as const },
                      { label: 'Documents', value: String(documents.length), icon: 'documents-outline' as const },
                    ].map(f => (
                      <View key={f.label} style={s.factCard}>
                        <Ionicons name={f.icon} size={15} color="#3B82F6" style={{ marginBottom: 6 }} />
                        <Text style={s.factLbl}>{f.label}</Text>
                        <Text style={s.factVal}>{f.value}</Text>
                      </View>
                    ))}

                    {!!(selected as any)?.pnpeCard?.cardNumber && (
                      <Pressable style={[s.factCard, s.factCardPnpe]} onPress={() => openCard(selected)}>
                        <Ionicons name="card-outline" size={18} color="#86EFAC" style={{ marginBottom: 6 }} />
                        <Text style={s.factLblPnpe}>Carte PNPE</Text>
                        <Text style={s.factValPnpe}>{(selected as any).pnpeCard.cardNumber}</Text>
                      </Pressable>
                    )}
                  </View>
                </View>

                <View style={s.tabsRow}>
                  {TABS.map(t => (
                    <Pressable
                      key={t.key}
                      onPress={() => setActiveTab(t.key)}
                      style={[s.tab, activeTab === t.key && s.tabActive]}
                    >
                      <Ionicons name={t.icon} size={14} color={activeTab === t.key ? '#fff' : '#475569'} />
                      <Text style={[s.tabTxt, activeTab === t.key && s.tabTxtActive]}>{t.label}</Text>
                      {t.key === 'documents' && documents.length > 0 && (
                        <View style={[s.tabBadge, activeTab === t.key && s.tabBadgeActive]}>
                          <Text style={[s.tabBadgeTxt, activeTab === t.key && { color: '#1D4ED8' }]}>{documents.length}</Text>
                        </View>
                      )}
                    </Pressable>
                  ))}
                </View>

                {activeTab === 'overview' && (
                  <>
                    <SectionCard title="Synthèse opérationnelle" subtitle="Vision globale du dossier et de la carte PNPE.">
                      <View style={s.overviewGrid}>
                        {[
                          { label: 'Dossier', value: selected.dossierNumber || '—' },
                          { label: 'OPEN', value: selected.openNumber || '—' },
                          { label: 'Téléphone', value: selected.phone || '—' },
                          { label: 'Ville', value: selected.city || '—' },
                          { label: 'Compétence', value: selected.primarySkill || '—' },
                          { label: 'Conseiller', value: selected.assignedAgentName || '—' },
                          { label: 'Documents', value: String(documents.length) },
                        ].map(i => (
                          <View key={i.label} style={s.infoCard}>
                            <Text style={s.infoLabel}>{i.label}</Text>
                            <Text style={s.infoValue}>{i.value}</Text>
                          </View>
                        ))}
                      </View>

                      {!!(selected as any)?.pnpeCard?.cardNumber && (
                        <View style={s.inlinePnpeBanner}>
                          <View style={{ flex: 1 }}>
                            <Text style={s.inlinePnpeTitle}>Carte d'identité PNPE disponible</Text>
                            <Text style={s.inlinePnpeSub}>
                              {(selected as any).pnpeCard.cardNumber}
                            </Text>
                          </View>
                          <PrimaryButton label="Ouvrir la carte" onPress={() => openCard(selected)} />
                        </View>
                      )}
                    </SectionCard>

                    <SectionCard title="Performance conseiller" subtitle="Vue consolidée du conseiller affecté.">
                      {performance ? (
                        <View style={s.overviewGrid}>
                          <View style={s.infoCard}>
                            <Text style={s.infoLabel}>Entretiens</Text>
                            <Text style={s.infoValue}>{String((performance as any).interviewsCount ?? '—')}</Text>
                          </View>
                          <View style={s.infoCard}>
                            <Text style={s.infoLabel}>Insertions</Text>
                            <Text style={s.infoValue}>{String((performance as any).insertionsCount ?? '—')}</Text>
                          </View>
                          <View style={s.infoCard}>
                            <Text style={s.infoLabel}>Formations</Text>
                            <Text style={s.infoValue}>{String((performance as any).trainingsCount ?? '—')}</Text>
                          </View>
                          <View style={s.infoCard}>
                            <Text style={s.infoLabel}>Suivis</Text>
                            <Text style={s.infoValue}>{String((performance as any).followUpsCount ?? '—')}</Text>
                          </View>
                        </View>
                      ) : (
                        <ListEmpty title="Aucune performance chargée" message="Aucune donnée conseiller exploitable pour ce dossier." />
                      )}
                    </SectionCard>
                  </>
                )}

                {activeTab === 'documents' && (
                  <>
                    <SectionCard title="Pilotage documentaire" subtitle="Lecture, ajout, téléchargement et prévisualisation.">
                      <View style={s.docStatsRow}>
                        {[
                          { label: 'Documents', value: docStats.total, icon: 'documents-outline' as const },
                          { label: 'Vérifiés', value: docStats.verified, icon: 'shield-checkmark-outline' as const },
                          { label: 'CV', value: docStats.cvCount, icon: 'document-text-outline' as const },
                          { label: 'Identité', value: docStats.idCount, icon: 'card-outline' as const },
                        ].map(k => (
                          <View key={k.label} style={s.docStatCard}>
                            <Ionicons name={k.icon} size={16} color="#2563EB" />
                            <Text style={s.docStatVal}>{k.value}</Text>
                            <Text style={s.docStatLbl}>{k.label}</Text>
                          </View>
                        ))}
                      </View>

                      <View style={s.uploadPanel}>
                        <View style={s.filterRow}>
                          <View style={s.filterBlock}>
                            <Text style={s.filterLbl}>Type document</Text>
                            <View style={s.pickerWrap}>
                              <Picker
                                selectedValue={uploadState.documentType}
                                onValueChange={v => setUploadState(p => ({
                                  ...p,
                                  documentType: String(v),
                                  side: defaultSide(String(v)),
                                  documentNumber: buildDocNumber(String(v), documents.length),
                                }))}
                              >
                                {DOC_TYPES.map(d => <Picker.Item key={d.value} label={d.label} value={d.value} />)}
                              </Picker>
                            </View>
                          </View>

                          <View style={s.filterBlock}>
                            <Text style={s.filterLbl}>Face</Text>
                            <View style={s.pickerWrap}>
                              <Picker
                                selectedValue={uploadState.side}
                                onValueChange={v => setUploadState(p => ({ ...p, side: String(v) }))}
                              >
                                {DOC_SIDES.map(d => <Picker.Item key={d.value} label={d.label} value={d.value} />)}
                              </Picker>
                            </View>
                          </View>
                        </View>

                        <TextInput
                          style={s.input}
                          value={uploadState.label}
                          onChangeText={v => setUploadState(p => ({ ...p, label: v }))}
                          placeholder="Libellé du document"
                          placeholderTextColor="#94A3B8"
                        />

                        <TextInput
                          style={s.input}
                          value={uploadState.documentNumber}
                          onChangeText={v => setUploadState(p => ({ ...p, documentNumber: v }))}
                          placeholder="Numéro du document"
                          placeholderTextColor="#94A3B8"
                        />

                        <PrimaryButton
                          label="Ajouter un document"
                          onPress={handleUploadDocument}
                          loading={uploadingDoc}
                        />
                      </View>
                    </SectionCard>

                    <SectionCard title="Liste des documents" subtitle={`${documents.length} fichier(s) rattaché(s) au dossier.`}>
                      {documents.length === 0 ? (
                        <ListEmpty title="Aucun document" message="Aucune pièce n'est encore rattachée à ce dossier." />
                      ) : (
                        <View style={s.docList}>
                          {documents.map(doc => {
                            const meta = docKindMeta(doc);
                            const sideValue = (doc as any).documentSide || (doc as any).side;
                            const previewable = isPreviewableDocument(doc);
                            const kind = getDocumentKind(doc);

                            return (
                              <View key={doc.id} style={s.docCard}>
                                <View style={[s.docIconWrap, { backgroundColor: meta.bg }]}>
                                  <Ionicons name={meta.icon as any} size={18} color={meta.fg} />
                                </View>

                                <View style={{ flex: 1 }}>
                                  <Text style={s.docName}>
                                    {doc.label || doc.originalFilename || `Document #${doc.id}`}
                                  </Text>
                                  <Text style={s.docMeta}>
                                    {docTypeLabel(doc.documentType)} · {docSideLabel(sideValue)} · {fmtSize(doc.sizeInBytes)}
                                  </Text>
                                  <Text style={s.docMeta}>
                                    {doc.documentNumber || '—'} · {kind.toUpperCase()} · {previewable ? 'Lisible' : 'Fichier'}
                                  </Text>
                                </View>

                                <View style={s.docActions}>
                                  <Pressable style={s.docActionBtn} onPress={() => setDocViewer({ visible: true, doc })}>
                                    <Ionicons name="eye-outline" size={16} color="#1D4ED8" />
                                  </Pressable>
                                  <Pressable style={s.docActionBtn} onPress={() => handleOpenDocExternal(doc)}>
                                    {openingDocId === doc.id ? (
                                      <ActivityIndicator size="small" color="#1D4ED8" />
                                    ) : (
                                      <Ionicons name="open-outline" size={16} color="#1D4ED8" />
                                    )}
                                  </Pressable>
                                  <Pressable style={s.docActionBtn} onPress={() => handleDownloadDoc(doc)}>
                                    <Ionicons name="download-outline" size={16} color="#1D4ED8" />
                                  </Pressable>
                                </View>
                              </View>
                            );
                          })}
                        </View>
                      )}
                    </SectionCard>
                  </>
                )}

                {activeTab === 'history' && (
                  <SectionCard title="Historique conseiller" subtitle="Traçabilité des actions enregistrées.">
                    {history.length === 0 ? (
                      <ListEmpty title="Aucun historique" message="Aucune action conseiller n'a encore été enregistrée." />
                    ) : (
                      <View style={s.timeline}>
                        {history.map(row => (
                          <View key={row.id} style={s.timelineItem}>
                            <View style={s.timelineDot} />
                            <View style={s.timelineCard}>
                              <Text style={s.timelineTitle}>{actionTypeLabel((row as any).actionType)}</Text>
                              <Text style={s.timelineSummary}>{(row as any).summary || '—'}</Text>
                              {!!(row as any).details && <Text style={s.timelineDetails}>{(row as any).details}</Text>}
                              <Text style={s.timelineMeta}>{fmtDT((row as any).createdAt)}</Text>
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                  </SectionCard>
                )}

                {activeTab === 'actions' && (
                  <SectionCard title="Nouvelle action conseiller" subtitle="Enregistrement métier sur le dossier sélectionné.">
                    <View style={s.filterBlock}>
                      <Text style={s.filterLbl}>Type d'action</Text>
                      <View style={s.pickerWrap}>
                        <Picker selectedValue={actionType} onValueChange={v => setActionType(String(v))}>
                          {ACTION_TYPES.map(a => <Picker.Item key={a.value} label={a.label} value={a.value} />)}
                        </Picker>
                      </View>
                    </View>

                    <TextInput
                      style={s.input}
                      value={actionSummary}
                      onChangeText={setActionSummary}
                      placeholder="Résumé de l'action"
                      placeholderTextColor="#94A3B8"
                    />

                    <TextInput
                      style={[s.input, s.textarea]}
                      value={actionDetails}
                      onChangeText={setActionDetails}
                      placeholder="Détails"
                      placeholderTextColor="#94A3B8"
                      multiline
                    />

                    <TextInput
                      style={s.input}
                      value={actionNextDate}
                      onChangeText={setActionNextDate}
                      placeholder="Prochaine échéance (YYYY-MM-DD)"
                      placeholderTextColor="#94A3B8"
                    />

                    <PrimaryButton
                      label="Enregistrer l'action"
                      onPress={handleCreateAction}
                      loading={creatingAction}
                    />
                  </SectionCard>
                )}
              </>
            )}
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={cardViewer.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setCardViewer({ visible: false, item: null })}
      >
        <View style={s.backdrop}>
          <View style={[s.modalCard, s.cardModalCard]}>
            <View style={s.cardModalHead}>
              <View style={s.cardModalHeadIcon}>
                <Ionicons name="card-outline" size={20} color="#93C5FD" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.cardModalTitle}>Carte d'identité PNPE</Text>
                {cardViewer.item && (
                  <Text style={s.cardModalSub}>
                    {cardViewer.item.firstName} {cardViewer.item.lastName} — {(cardViewer.item as any)?.pnpeCard?.cardNumber}
                  </Text>
                )}
              </View>
              <Pressable style={s.cardModalClose} onPress={() => setCardViewer({ visible: false, item: null })}>
                <Ionicons name="close-outline" size={20} color="#0F172A" />
              </Pressable>
            </View>

            {cardViewer.item && (() => {
              const item = cardViewer.item;
              const pnpe = (item as any)?.pnpeCard;

              return (
                <>
                  <View style={s.pnpeCard}>
                    <View style={s.pnpeGlow} />
                    <View style={s.pnpeAccent} />

                    <View style={s.pnpeTop}>
                      <View>
                        <View style={s.pnpePill}>
                          <View style={s.pnpePillDot} />
                          <Text style={s.pnpeEyebrow}>République Gabonaise · Programme National Pour l'Emploi</Text>
                        </View>
                        <Text style={s.pnpeTitle}>Carte d'identité PNPE</Text>
                        <Text style={s.pnpeSub}>Carte professionnelle demandeur d'emploi</Text>
                      </View>

                      <View style={s.pnpeBadge}>
                        <View style={s.pnpeBadgeDot} />
                        <Text style={s.pnpeBadgeTxt}>{pnpe?.status || 'ACTIVE'}</Text>
                      </View>
                    </View>

                    <View style={s.pnpeBody}>
                      <View style={s.pnpeInfo}>
                        {[
                          { label: 'Nom complet', value: `${item.firstName} ${item.lastName}`, lg: true },
                          { label: 'N° Dossier', value: item.dossierNumber || '—' },
                          { label: 'N° OPEN', value: item.openNumber || '—' },
                          { label: 'Carte PNPE', value: pnpe?.cardNumber || '—' },
                          { label: 'Agence', value: item.agencyName || '—' },
                          { label: 'Ville', value: item.city || '—' },
                          { label: 'Téléphone', value: item.phone || '—' },
                          { label: 'Compétence', value: item.primarySkill || '—' },
                        ].map(f => (
                          <View key={f.label} style={s.pnpeField}>
                            <Text style={s.pnpeFieldLbl}>{f.label}</Text>
                            <Text style={[s.pnpeFieldVal, (f as any).lg && s.pnpeFieldValLg]}>{f.value}</Text>
                          </View>
                        ))}
                      </View>

                      <View style={s.pnpeQrWrap}>
                        <View style={s.pnpeQrFrame}>
                          {pnpe?.qrCodeBase64 ? (
                            <Image source={{ uri: pnpe.qrCodeBase64 }} style={s.pnpeQr} resizeMode="contain" />
                          ) : (
                            <View style={s.pnpeQrFallback}>
                              <Ionicons name="qr-code-outline" size={42} color="#94A3B8" />
                              <Text style={s.pnpeQrFallbackTxt}>QR non disponible</Text>
                            </View>
                          )}
                        </View>
                        <Text style={s.pnpeQrCaption}>Authentification PNPE</Text>
                      </View>
                    </View>

                    <View style={s.pnpeFooter}>
                      {[
                        { label: 'Statut', value: pnpe?.status || 'ACTIVE' },
                        { label: 'Conseiller', value: item.assignedAgentName || '—' },
                        { label: 'Création', value: fmtDT(pnpe?.createdAt || pnpe?.issuedAt || (item as any).createdAt) },
                      ].map(f => (
                        <View key={f.label} style={s.pnpeFooterCard}>
                          <Text style={s.pnpeFooterLabel}>{f.label}</Text>
                          <Text style={s.pnpeFooterValue}>{f.value}</Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  <View style={s.modalFooter}>
                    <PrimaryButton
                      label="Fermer"
                      onPress={() => setCardViewer({ visible: false, item: null })}
                      variant="outline"
                    />
                    {Platform.OS === 'web' && (
                      <PrimaryButton label="Imprimer la carte" onPress={printCard} />
                    )}
                  </View>
                </>
              );
            })()}
          </View>
        </View>
      </Modal>

      <Modal
        visible={docViewer.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setDocViewer({ visible: false, doc: null })}
      >
        <View style={s.backdrop}>
          <View style={[s.modalCard, s.viewerModalCard]}>
            <View style={s.modalHead}>
              <View style={{ flex: 1 }}>
                <Text style={s.modalTitle}>Lecteur de document</Text>
                {docViewer.doc && (
                  <Text style={s.modalSub}>
                    {docViewer.doc.label || docViewer.doc.originalFilename || `Document #${docViewer.doc.id}`}
                  </Text>
                )}
              </View>

              <Pressable style={s.modalClose} onPress={() => setDocViewer({ visible: false, doc: null })}>
                <Ionicons name="close-outline" size={20} color="#0F172A" />
              </Pressable>
            </View>

            {docViewer.doc ? (
              <>
                <View style={s.viewerMetaGrid}>
                  {[
                    { label: 'Type', value: docTypeLabel(docViewer.doc.documentType) },
                    { label: 'Face', value: docSideLabel((docViewer.doc as any).documentSide || (docViewer.doc as any).side) },
                    { label: 'Nom fichier', value: docViewer.doc.originalFilename || '—' },
                    { label: 'Numéro', value: docViewer.doc.documentNumber || '—' },
                  ].map(meta => (
                    <View key={meta.label} style={s.viewerMetaCard}>
                      <Text style={s.viewerMetaLabel}>{meta.label}</Text>
                      <Text style={s.viewerMetaValue} numberOfLines={2}>{meta.value}</Text>
                    </View>
                  ))}
                </View>

                <View style={s.viewerSurface}>
                  {currentDocKind === 'image' && (currentPreviewUrl || currentDownloadUrl) ? (
                    <Image
                      source={{ uri: currentPreviewUrl || currentDownloadUrl }}
                      style={s.viewerImage}
                      resizeMode="contain"
                    />
                  ) : ['word', 'spreadsheet', 'slides'].includes(currentDocKind) &&
                    Platform.OS === 'web' &&
                    currentOfficeViewerUrl ? (
                    <WebOfficeFrame
                      uri={currentOfficeViewerUrl}
                      title={docViewer.doc.originalFilename || 'document-office'}
                    />
                  ) : currentPreviewable && Platform.OS === 'web' && currentPreferredViewerUrl ? (
                    <WebPreviewFrame
                      uri={currentPreferredViewerUrl}
                      title={docViewer.doc.originalFilename || 'document'}
                    />
                  ) : (
                    <View style={s.viewerEmpty}>
                      <Ionicons name={docTypeIcon(docViewer.doc.documentType) as any} size={42} color="#94A3B8" />
                      <Text style={s.viewerEmptyTitle}>Prévisualisation indisponible</Text>
                      <Text style={s.viewerEmptySub}>Ouvrez ou téléchargez le document avec les actions ci-dessous.</Text>
                    </View>
                  )}
                </View>

                <View style={s.modalFooter}>
                  <PrimaryButton label="Ouvrir" variant="outline" onPress={() => handleOpenDocExternal(docViewer.doc!)} />
                  <PrimaryButton label="Télécharger" onPress={() => handleDownloadDoc(docViewer.doc!)} />
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F6F8FC',
  },
  scroll: {
    padding: 16,
    paddingBottom: 42,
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
    right: -40,
    width: 260,
    height: 260,
    borderRadius: 200,
    backgroundColor: 'rgba(59,130,246,0.18)',
  },
  heroRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
  },
  heroIconRing: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(96,165,250,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginBottom: 10,
  },
  pillDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: '#60A5FA',
  },
  pillText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
  },
  heroSub: {
    color: '#CBD5E1',
    marginTop: 6,
    lineHeight: 20,
  },
  rolePills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 16,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  rolePillTxt: {
    color: '#0F172A',
    fontWeight: '700',
    fontSize: 12,
  },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 16,
  },
  kpi: {
    minWidth: 120,
    flexGrow: 1,
    borderRadius: 20,
    padding: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 6,
  },
  kpiVal: {
    fontSize: 22,
    fontWeight: '900',
  },
  kpiLbl: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '700',
  },

  fbOk: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  fbOkTxt: {
    flex: 1,
    color: '#065F46',
    fontWeight: '700',
  },
  fbErr: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  fbErrTxt: {
    flex: 1,
    color: '#991B1B',
    fontWeight: '700',
  },

  searchBox: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF',
  },
  searchInput: {
    flex: 1,
    color: '#0F172A',
  },
  filterRow: {
    gap: 12,
    marginTop: 14,
  },
  filterBlock: {
    gap: 8,
  },
  filterLbl: {
    color: '#334155',
    fontWeight: '800',
    fontSize: 12,
  },
  pickerWrap: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    overflow: 'hidden',
  },
  filterActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    flexWrap: 'wrap',
  },

  loader: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 34,
    gap: 10,
  },
  loaderTxt: {
    color: '#64748B',
    fontWeight: '700',
  },

  tableShell: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFF',
  },
  tHead: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    minHeight: 50,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  th: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0F172A',
    paddingHorizontal: 8,
  },
  tRow: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    minHeight: 74,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FFF',
  },
  tRowAlt: {
    backgroundColor: '#FCFDFE',
  },
  td: {
    color: '#334155',
    fontWeight: '700',
    paddingHorizontal: 8,
  },

  cIdx: { width: 50 },
  cName: { width: 240 },
  cDossier: { width: 160 },
  cCity: { width: 120 },
  cSkill: { width: 160 },
  cAgency: { width: 170 },
  cCounselor: { width: 170 },
  cDocuments: { width: 120 },
  cNoShow: { width: 100 },
  cStatus: { width: 180 },
  cCard: { width: 120 },
  cActions: { width: 120 },

  avatarCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTxt: {
    color: '#1D4ED8',
    fontWeight: '900',
  },
  cellName: {
    color: '#0F172A',
    fontWeight: '900',
  },
  cellSub: {
    marginTop: 3,
    color: '#64748B',
    fontSize: 11,
    fontWeight: '700',
  },

  docCountBadge: {
    minWidth: 54,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: '#EFF6FF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  docCountBadgeEmpty: {
    minWidth: 54,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: '#F8FAFC',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  docCountText: {
    color: '#1D4ED8',
    fontWeight: '900',
    fontSize: 12,
  },
  docCountTextEmpty: {
    color: '#94A3B8',
    fontWeight: '900',
    fontSize: 12,
  },

  noShowBadge: {
    minWidth: 32,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
  },
  noShowTxt: {
    color: '#B91C1C',
    fontWeight: '900',
    fontSize: 12,
  },
  cleanBadge: {
    minWidth: 32,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
  },
  cleanTxt: {
    color: '#047857',
    fontWeight: '900',
    fontSize: 12,
  },

  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badgeDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  badgeTxt: {
    fontSize: 11,
    fontWeight: '900',
  },

  cardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#2563EB',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  cardBtnTxt: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '900',
  },
  noCard: {
    color: '#94A3B8',
    fontWeight: '800',
  },
  btnOpen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  btnOpenTxt: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '900',
  },

  detailHero: {
    borderRadius: 26,
    padding: 18,
    backgroundColor: '#0F172A',
    overflow: 'hidden',
    marginBottom: 16,
  },
  detailHeroGlow: {
    position: 'absolute',
    top: -90,
    right: -30,
    width: 220,
    height: 220,
    borderRadius: 999,
    backgroundColor: 'rgba(59,130,246,0.16)',
  },
  detailTop: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  detailAvatar: {
    width: 64,
    height: 64,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailAvatarTxt: {
    color: '#FFF',
    fontSize: 22,
    fontWeight: '900',
  },
  detailName: {
    color: '#FFF',
    fontSize: 22,
    fontWeight: '900',
  },
  detailMeta: {
    color: '#CBD5E1',
    marginTop: 4,
    fontWeight: '600',
  },
  detailFacts: {
    marginTop: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  factCard: {
    minWidth: 145,
    flexGrow: 1,
    borderRadius: 18,
    padding: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  factLbl: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 6,
  },
  factVal: {
    color: '#FFF',
    fontWeight: '900',
  },
  factCardPnpe: {
    backgroundColor: 'rgba(22,163,74,0.14)',
    borderColor: 'rgba(134,239,172,0.25)',
  },
  factLblPnpe: {
    color: '#D1FAE5',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 6,
  },
  factValPnpe: {
    color: '#FFF',
    fontWeight: '900',
  },

  tabsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabActive: {
    backgroundColor: '#1D4ED8',
    borderColor: '#1D4ED8',
  },
  tabTxt: {
    color: '#334155',
    fontWeight: '800',
    fontSize: 12,
  },
  tabTxtActive: {
    color: '#FFF',
  },
  tabBadge: {
    minWidth: 20,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
  },
  tabBadgeActive: {
    backgroundColor: '#FFF',
  },
  tabBadgeTxt: {
    color: '#1D4ED8',
    fontWeight: '900',
    fontSize: 11,
  },

  overviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  infoCard: {
    minWidth: 150,
    flexGrow: 1,
    backgroundColor: '#FFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  infoLabel: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 6,
  },
  infoValue: {
    color: '#0F172A',
    fontWeight: '900',
  },
  inlinePnpeBanner: {
    marginTop: 14,
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  inlinePnpeTitle: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 15,
  },
  inlinePnpeSub: {
    color: '#C4B5FD',
    marginTop: 4,
    fontWeight: '800',
  },

  docStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 14,
  },
  docStatCard: {
    minWidth: 120,
    flexGrow: 1,
    backgroundColor: '#FFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    gap: 5,
  },
  docStatVal: {
    color: '#0F172A',
    fontSize: 22,
    fontWeight: '900',
  },
  docStatLbl: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '800',
  },
  uploadPanel: {
    gap: 12,
  },
  input: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFF',
    paddingHorizontal: 14,
    color: '#0F172A',
  },
  textarea: {
    height: 120,
    paddingTop: 14,
    textAlignVertical: 'top',
  },

  docList: {
    gap: 12,
  },
  docCard: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    borderRadius: 18,
    padding: 14,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  docIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docName: {
    color: '#0F172A',
    fontWeight: '900',
  },
  docMeta: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 3,
    fontWeight: '700',
  },
  docActions: {
    flexDirection: 'row',
    gap: 8,
  },
  docActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
  },

  timeline: {
    gap: 14,
  },
  timelineItem: {
    flexDirection: 'row',
    gap: 12,
  },
  timelineDot: {
    width: 14,
    height: 14,
    borderRadius: 999,
    backgroundColor: '#2563EB',
    marginTop: 6,
  },
  timelineCard: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  timelineTitle: {
    color: '#1D4ED8',
    fontWeight: '900',
  },
  timelineSummary: {
    color: '#0F172A',
    marginTop: 6,
    fontWeight: '800',
  },
  timelineDetails: {
    color: '#475569',
    marginTop: 6,
    lineHeight: 20,
  },
  timelineMeta: {
    color: '#94A3B8',
    marginTop: 8,
    fontSize: 12,
    fontWeight: '700',
  },

  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 1120,
    backgroundColor: '#F8FAFC',
    borderRadius: 28,
    padding: 18,
  },
  cardModalCard: {
    maxWidth: 1100,
  },
  viewerModalCard: {
    maxWidth: 1100,
    maxHeight: '92%',
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  modalTitle: {
    color: '#0F172A',
    fontWeight: '900',
    fontSize: 18,
  },
  modalSub: {
    color: '#64748B',
    marginTop: 4,
    fontWeight: '700',
  },
  modalClose: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'flex-end',
    marginTop: 16,
    flexWrap: 'wrap',
  },

  cardModalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  cardModalHeadIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardModalTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '900',
  },
  cardModalSub: {
    color: '#64748B',
    marginTop: 4,
    fontWeight: '700',
  },
  cardModalClose: {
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
  pnpeAccent: {
    position: 'absolute',
    left: -30,
    bottom: -40,
    width: 140,
    height: 140,
    borderRadius: 999,
    backgroundColor: 'rgba(34,197,94,0.16)',
  },
  pnpeTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 18,
  },
  pnpePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.10)',
    marginBottom: 10,
  },
  pnpePillDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: '#60A5FA',
  },
  pnpeEyebrow: {
    color: '#BFDBFE',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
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
  pnpeBadge: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(134,239,172,0.30)',
    backgroundColor: 'rgba(34,197,94,0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pnpeBadgeDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: '#86EFAC',
  },
  pnpeBadgeTxt: {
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
  pnpeInfo: {
    flex: 1,
    minWidth: 280,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  pnpeField: {
    minWidth: 145,
    flexGrow: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 18,
    padding: 14,
  },
  pnpeFieldLbl: {
    color: '#93C5FD',
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  pnpeFieldVal: {
    color: '#FFF',
    fontWeight: '900',
  },
  pnpeFieldValLg: {
    fontSize: 16,
  },
  pnpeQrWrap: {
    width: 240,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pnpeQrFrame: {
    width: 210,
    height: 210,
    borderRadius: 24,
    backgroundColor: '#FFF',
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pnpeQr: {
    width: '100%',
    height: '100%',
  },
  pnpeQrFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pnpeQrFallbackTxt: {
    color: '#64748B',
    fontWeight: '800',
  },
  pnpeQrCaption: {
    color: '#CBD5E1',
    fontWeight: '700',
    fontSize: 12,
  },
  pnpeFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 18,
  },
  pnpeFooterCard: {
    minWidth: 150,
    flexGrow: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 18,
    padding: 14,
  },
  pnpeFooterLabel: {
    color: '#93C5FD',
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  pnpeFooterValue: {
    color: '#FFF',
    fontWeight: '900',
  },

  viewerMetaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 14,
  },
  viewerMetaCard: {
    minWidth: 160,
    flexGrow: 1,
    borderRadius: 18,
    padding: 14,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  viewerMetaLabel: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 6,
  },
  viewerMetaValue: {
    color: '#0F172A',
    fontWeight: '900',
  },
  viewerSurface: {
    height: 520,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  viewerImage: {
    width: '100%',
    height: '100%',
  },
  viewerEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 20,
  },
  viewerEmptyTitle: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '900',
  },
  viewerEmptySub: {
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
});