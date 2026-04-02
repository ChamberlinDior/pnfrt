import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import Svg, {
  Circle,
  G,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
  Defs,
  Text as SvgText,
} from 'react-native-svg';

import AppHeader from '@/components/AppHeader';
import { useAuth } from '@/context/AuthContext';
import { roleTitle } from '@/utils/roles';

import { fetchDashboardSummary } from '@/api/dashboard';
import { fetchPreRegistrations } from '@/api/preRegistrations';
import { fetchCompanies } from '@/api/companies';
import { fetchInterviews } from '@/api/interviews';
import { fetchPlacements } from '@/api/placements';
import { fetchTrainings } from '@/api/trainings';
import { fetchJobSeekers } from '@/api/jobSeekers';

import {
  CompanyResponse,
  DashboardSummary,
  InterviewResponse,
  JobSeekerResponse,
  PlacementResponse,
  PreRegistrationResponse,
  TrainingProgramResponse,
} from '@/types';

const T = {
  bg: '#020611',
  bg2: '#040B18',
  glass: 'rgba(10, 22, 42, 0.58)',
  glass2: 'rgba(11, 26, 48, 0.72)',
  glass3: 'rgba(8, 18, 35, 0.78)',
  line: 'rgba(116, 168, 255, 0.16)',
  lineStrong: 'rgba(116, 168, 255, 0.28)',
  white: '#FFFFFF',
  text: '#D9E9FF',
  textSoft: '#8FAFD3',
  textMuted: '#55739A',
  accent: '#25C6FF',
  accent2: '#58E1FF',
  green: '#27E7A1',
  teal: '#2ED7C4',
  violet: '#8C6CFF',
  pink: '#F472B6',
  gold: '#FFBC42',
  red: '#FF627E',
  shadow: '#000000',
};

const { width: SW } = Dimensions.get('window');
const IS_XL = SW >= 1320;
const IS_LG = SW >= 1080;
const IS_MD = SW >= 760;

type CounselorRank = {
  name: string;
  portfolio: number;
  interviews: number;
  trainings: number;
  preRegistrations: number;
  score: number;
};

type AgencyRank = {
  name: string;
  preRegistrations: number;
  jobSeekers: number;
  trainings: number;
  score: number;
};

type PartnerRank = {
  name: string;
  city?: string | null;
  interviews: number;
  hires: number;
  score: number;
};

const norm = <T,>(v: any): T[] =>
  Array.isArray(v) ? v : Array.isArray(v?.content) ? v.content : Array.isArray(v?.data) ? v.data : [];

const pct = (v: number, t: number) => (!t ? 0 : Math.round((v / t) * 100));
const fmt = (v: number) =>
  v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : v >= 1_000 ? `${(v / 1_000).toFixed(1)}k` : `${v}`;
const fmtDate = (v?: string | null) => (!v ? '—' : v.slice(0, 10));
const up = (v?: string | null) => (v ?? '').toUpperCase();

function statusLabel(s?: string | null): string {
  const map: Record<string, string> = {
    PLANNED: 'Planifiée',
    IN_PROGRESS: 'En cours',
    COMPLETED: 'Terminée',
    CANCELLED: 'Annulée',
    SCHEDULED: 'Planifié',
    CONFIRMED: 'Confirmé',
    HIRED: 'Recruté',
    NO_SHOW: 'Absent',
    DECLARED: 'Déclaré',
    FAILED: 'Échec',
    ENDED: 'Terminé',
  };
  return map[up(s)] ?? (s || '—');
}

function statusColor(s?: string | null): string {
  const map: Record<string, string> = {
    PLANNED: T.accent,
    IN_PROGRESS: T.teal,
    COMPLETED: T.green,
    CANCELLED: T.red,
    SCHEDULED: T.accent,
    CONFIRMED: T.green,
    HIRED: T.green,
    NO_SHOW: T.red,
    DECLARED: T.gold,
    FAILED: T.red,
    ENDED: T.textSoft,
  };
  return map[up(s)] ?? T.textSoft;
}

function GlassPanel({
  children,
  style,
  accent,
}: {
  children: React.ReactNode;
  style?: any;
  accent?: string;
}) {
  return (
    <View style={[ss.glassPanel, accent ? { borderColor: `${accent}55` } : null, style]}>
      <View style={ss.glowA} />
      <View style={ss.glowB} />
      {accent ? <View style={[ss.panelAccent, { backgroundColor: accent }]} /> : null}
      {children}
    </View>
  );
}

function SectionHeader({
  icon,
  title,
  right,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <View style={ss.sectionHeader}>
      <View style={ss.sectionIconWrap}>
        <Ionicons name={icon} size={12} color={T.accent} />
      </View>
      <Text style={ss.sectionTitle}>{title}</Text>
      {right ? right : null}
    </View>
  );
}

function KPI({
  value,
  label,
  sub,
  color,
}: {
  value: string;
  label: string;
  sub: string;
  color: string;
}) {
  return (
    <View style={[ss.kpiCard, { borderColor: `${color}28` }]}>
      <View style={[ss.kpiGlow, { backgroundColor: `${color}20` }]} />
      <Text style={[ss.kpiValue, { color }]}>{value}</Text>
      <Text style={ss.kpiLabel}>{label}</Text>
      <Text style={ss.kpiSub}>{sub}</Text>
    </View>
  );
}

function ArcGauge({
  value,
  max,
  color,
  label,
}: {
  value: number;
  max: number;
  color: string;
  label: string;
}) {
  const size = 88;
  const r = 27;
  const cx = size / 2;
  const cy = size / 2 + 4;
  const startDeg = -210;
  const sweepDeg = 240;
  const ratio = Math.min(1, value / Math.max(1, max));
  const endDeg = startDeg + sweepDeg * ratio;

  const toRad = (d: number) => (d * Math.PI) / 180;
  const pt = (deg: number) => ({
    x: cx + r * Math.cos(toRad(deg)),
    y: cy + r * Math.sin(toRad(deg)),
  });

  const s0 = pt(startDeg);
  const sE = pt(startDeg + sweepDeg);
  const fE = pt(endDeg);

  const bgArc = `M ${s0.x} ${s0.y} A ${r} ${r} 0 1 1 ${sE.x} ${sE.y}`;
  const fgArc = value > 0 ? `M ${s0.x} ${s0.y} A ${r} ${r} 0 ${endDeg - startDeg > 180 ? 1 : 0} 1 ${fE.x} ${fE.y}` : '';

  const gid = `g-${label.replace(/\s+/g, '-')}`;

  return (
    <View style={ss.gaugeBox}>
      <Svg width={size} height={size * 0.82}>
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={color} stopOpacity="0.35" />
            <Stop offset="100%" stopColor={color} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Path d={bgArc} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={8} strokeLinecap="round" />
        {fgArc ? <Path d={fgArc} fill="none" stroke={`url(#${gid})`} strokeWidth={8} strokeLinecap="round" /> : null}
        <SvgText x={cx} y={cy + 2} textAnchor="middle" fill={T.white} fontSize={15} fontWeight="700">
          {value}
        </SvgText>
        <SvgText x={cx} y={cy + 17} textAnchor="middle" fill={T.textSoft} fontSize={9}>
          {pct(value, max)}%
        </SvgText>
      </Svg>
      <Text style={[ss.gaugeLabel, { color }]}>{label}</Text>
    </View>
  );
}

function RankBadge({ rank, color }: { rank: number; color: string }) {
  const size = 26;
  const cx = size / 2;
  const cy = size / 2;
  const r = 10;
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
  }).join(' ');

  return (
    <Svg width={size} height={size}>
      <Polygon points={pts} fill={`${color}22`} stroke={color} strokeWidth={1} />
      <SvgText x={cx} y={cy + 4} textAnchor="middle" fill={color} fontSize={11} fontWeight="700">
        {rank}
      </SvgText>
    </Svg>
  );
}

function RankRow({
  rank,
  title,
  sub,
  score,
  total,
  color,
}: {
  rank: number;
  title: string;
  sub: string;
  score: number;
  total: number;
  color: string;
}) {
  return (
    <View style={ss.rankRow}>
      <RankBadge rank={rank} color={color} />
      <View style={{ flex: 1 }}>
        <Text style={ss.rankTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={ss.rankSub} numberOfLines={1}>
          {sub}
        </Text>
        <View style={ss.rankTrack}>
          <View style={[ss.rankFill, { width: `${Math.max(4, pct(score, total))}%`, backgroundColor: color }]} />
        </View>
      </View>
      <View style={ss.rankRight}>
        <Text style={[ss.rankScore, { color }]}>{score}</Text>
        <Text style={ss.rankPct}>{pct(score, total)}%</Text>
      </View>
    </View>
  );
}

function ActivityRow({
  title,
  sub,
  status,
  date,
}: {
  title: string;
  sub: string;
  status: string;
  date: string;
}) {
  const c = statusColor(status);

  return (
    <View style={ss.activityRow}>
      <View style={[ss.activityDot, { backgroundColor: c }]} />
      <View style={{ flex: 1 }}>
        <Text style={ss.activityTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={ss.activitySub} numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <View style={ss.activityRight}>
        <View style={[ss.statusChip, { backgroundColor: `${c}18`, borderColor: `${c}40` }]}>
          <Text style={[ss.statusChipText, { color: c }]}>{statusLabel(status)}</Text>
        </View>
        <Text style={ss.activityDate}>{date}</Text>
      </View>
    </View>
  );
}

function MiniBars({
  data,
  color,
}: {
  data: { label: string; value: number }[];
  color: string;
}) {
  const W = IS_LG ? 320 : 280;
  const rowH = 24;
  const H = data.length * rowH + 4;
  const maxV = Math.max(...data.map((d) => d.value), 1);

  return (
    <Svg width={W} height={H}>
      {data.map((d, i) => {
        const y = i * rowH + 4;
        const fillW = Math.max(4, (d.value / maxV) * (W - 112));
        return (
          <G key={i}>
            <SvgText x={86} y={y + 13} textAnchor="end" fill={T.textSoft} fontSize={10}>
              {d.label}
            </SvgText>
            <Rect x={94} y={y + 4} width={W - 104} height={12} rx={6} fill="rgba(255,255,255,0.06)" />
            <Rect x={94} y={y + 4} width={fillW} height={12} rx={6} fill={color} opacity={0.85} />
            <SvgText x={94 + fillW + 6} y={y + 14} fill={color} fontSize={10} fontWeight="700">
              {d.value}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

function DonutChart({ segments }: { segments: { color: string; value: number; label: string }[] }) {
  const size = 112;
  const cx = size / 2;
  const cy = size / 2;
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  let angle = -Math.PI / 2;
  const arcs: { d: string; color: string }[] = [];

  segments.forEach((seg) => {
    if (seg.value <= 0) return;
    const sweep = (seg.value / total) * 2 * Math.PI;
    const r1 = 30;
    const r2 = 46;
    const x1 = cx + r1 * Math.cos(angle);
    const y1 = cy + r1 * Math.sin(angle);
    const x2 = cx + r2 * Math.cos(angle);
    const y2 = cy + r2 * Math.sin(angle);
    const endA = angle + sweep;
    const x3 = cx + r2 * Math.cos(endA);
    const y3 = cy + r2 * Math.sin(endA);
    const x4 = cx + r1 * Math.cos(endA);
    const y4 = cy + r1 * Math.sin(endA);
    const large = sweep > Math.PI ? 1 : 0;
    arcs.push({
      color: seg.color,
      d: `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r1} ${r1} 0 ${large} 1 ${x4.toFixed(2)} ${y4.toFixed(2)} L ${x3.toFixed(2)} ${y3.toFixed(2)} A ${r2} ${r2} 0 ${large} 0 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`,
    });
    angle += sweep + 0.035;
  });

  return (
    <Svg width={size} height={size}>
      <Circle cx={cx} cy={cy} r={22} fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.08)" strokeWidth={1} />
      {arcs.map((a, i) => (
        <Path key={i} d={a.d} fill={a.color} opacity={0.92} />
      ))}
      <SvgText x={cx} y={cy + 5} textAnchor="middle" fill={T.white} fontSize={13} fontWeight="700">
        {total}
      </SvgText>
    </Svg>
  );
}

function HeroMiniStat({
  icon,
  value,
  label,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: number;
  label: string;
  color: string;
}) {
  return (
    <View style={[ss.heroMiniStat, { borderColor: `${color}28` }]}>
      <View style={[ss.heroMiniIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={13} color={color} />
      </View>
      <View>
        <Text style={[ss.heroMiniValue, { color }]}>{value}</Text>
        <Text style={ss.heroMiniLabel}>{label}</Text>
      </View>
    </View>
  );
}

function QuickBtn({
  icon,
  label,
  color,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={[ss.quickBtn, { borderColor: `${color}25` }]} onPress={onPress} activeOpacity={0.82}>
      <View style={[ss.quickIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={15} color={color} />
      </View>
      <Text style={ss.quickLabel}>{label}</Text>
      <Feather name="chevron-right" size={13} color={T.textMuted} />
    </TouchableOpacity>
  );
}

export default function HomeScreen({ navigation }: any) {
  const { session } = useAuth();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [preRegistrations, setPreRegistrations] = useState<PreRegistrationResponse[]>([]);
  const [jobSeekers, setJobSeekers] = useState<JobSeekerResponse[]>([]);
  const [companies, setCompanies] = useState<CompanyResponse[]>([]);
  const [interviews, setInterviews] = useState<InterviewResponse[]>([]);
  const [placements, setPlacements] = useState<PlacementResponse[]>([]);
  const [trainings, setTrainings] = useState<TrainingProgramResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [warning, setWarning] = useState('');

  const role = session?.role ?? 'ROLE_CONSEILLER';
  const fullName = (session?.fullName ?? '').trim().toLowerCase();
  const agencyName = (session?.agencyName ?? '').trim().toLowerCase();
  const isExec = ['ROLE_DG', 'ROLE_ADMIN_CENTRAL', 'ROLE_SUPER_ADMIN', 'ROLE_CEO'].includes(role);
  const isManager = role === 'ROLE_RESPONSABLE_AGENCE';
  const isCounsel = role === 'ROLE_CONSEILLER';

  const loadAll = useCallback(async () => {
    setLoading(true);
    setWarning('');

    try {
      const [sR, pR, jR, cR, iR, plR, tR] = await Promise.allSettled([
        fetchDashboardSummary(),
        fetchPreRegistrations(),
        fetchJobSeekers(),
        fetchCompanies(),
        fetchInterviews(),
        fetchPlacements(),
        fetchTrainings(),
      ]);

      if (sR.status === 'fulfilled') setSummary(sR.value);
      else setSummary(null);

      setPreRegistrations(pR.status === 'fulfilled' ? norm(pR.value) : []);
      setJobSeekers(jR.status === 'fulfilled' ? norm(jR.value) : []);
      setCompanies(cR.status === 'fulfilled' ? norm(cR.value) : []);
      setInterviews(iR.status === 'fulfilled' ? norm(iR.value) : []);
      setPlacements(plR.status === 'fulfilled' ? norm(plR.value) : []);
      setTrainings(tR.status === 'fulfilled' ? norm(tR.value) : []);

      const fails = [sR, pR, jR, cR, iR, plR, tR].filter((r) => r.status === 'rejected').length;
      if (fails) setWarning(`${fails} source(s) indisponible(s). Dashboard partiel.`);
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

  const scopedPR = useMemo(() => {
    if (isCounsel) {
      const m = preRegistrations.filter((p) => (p.counselorName ?? '').toLowerCase() === fullName);
      return m.length ? m : preRegistrations;
    }
    if (isManager && agencyName) {
      return preRegistrations.filter((p) => (p.agencyName ?? '').toLowerCase() === agencyName);
    }
    return preRegistrations;
  }, [preRegistrations, isCounsel, isManager, fullName, agencyName]);

  const scopedJS = useMemo(() => {
    if (isCounsel) {
      const m = jobSeekers.filter((j) => (j.assignedAgentName ?? '').toLowerCase() === fullName);
      return m.length ? m : jobSeekers;
    }
    if (isManager && agencyName) {
      return jobSeekers.filter((j) => (j.agencyName ?? '').toLowerCase() === agencyName);
    }
    return jobSeekers;
  }, [jobSeekers, isCounsel, isManager, fullName, agencyName]);

  const scopedTR = useMemo(() => {
    if (isCounsel) {
      const m = trainings.filter((t) => (t.trainerName ?? '').toLowerCase() === fullName);
      return m.length ? m : trainings;
    }
    if (isManager && agencyName) {
      return trainings.filter((t) => (t.agencyName ?? '').toLowerCase() === agencyName);
    }
    return trainings;
  }, [trainings, isCounsel, isManager, fullName, agencyName]);

  const K = useMemo(
    () => ({
      js: summary?.totalJobSeekers ?? scopedJS.length,
      pr: summary?.totalPreRegistrations ?? scopedPR.length,
      iv: summary?.totalInterviews ?? interviews.length,
      pl: summary?.totalPlacements ?? placements.length,
      co: summary?.totalCompanies ?? companies.length,
      tr: scopedTR.length,
    }),
    [summary, scopedJS, scopedPR, interviews, placements, companies, scopedTR]
  );

  const pipe = useMemo(() => {
    const tot = scopedPR.length;
    const treated = scopedPR.filter((p) =>
      ['VALIDATED', 'CONVERTED', 'CONVERTED_TO_JOB_SEEKER', 'TRAITEE'].includes(up(p.status))
    ).length;
    const pending = scopedPR.filter((p) =>
      ['DRAFT', 'SUBMITTED', 'PENDING', 'SCANNING', 'DOCUMENTS_PENDING'].includes(up(p.status))
    ).length;
    const ready = scopedPR.filter((p) => ['READY_FOR_COUNSELOR', 'COUNSELOR_CONNECTED'].includes(up(p.status))).length;
    const plannedI = interviews.filter((i) => ['SCHEDULED', 'CONFIRMED'].includes(up(i.status))).length;
    const activeT = scopedTR.filter((t) => up(t.status) === 'IN_PROGRESS').length;
    const hiredI = interviews.filter((i) => up(i.status) === 'HIRED').length;
    const confP = placements.filter((p: any) => up(p.employmentStatus) === 'CONFIRMED').length;

    return { tot, treated, pending, ready, plannedI, activeT, hiredI, confP };
  }, [scopedPR, interviews, scopedTR, placements]);

  const agencyRank = useMemo<AgencyRank[]>(() => {
    const m = new Map<string, AgencyRank>();

    const g = (n?: string | null) => {
      const key = (n || 'N/A').trim();
      if (!m.has(key)) {
        m.set(key, { name: key, preRegistrations: 0, jobSeekers: 0, trainings: 0, score: 0 });
      }
      return m.get(key)!;
    };

    scopedPR.forEach((p) => g(p.agencyName).preRegistrations++);
    scopedJS.forEach((j) => g(j.agencyName).jobSeekers++);
    scopedTR.forEach((t) => g(t.agencyName).trainings++);

    return Array.from(m.values())
      .map((r) => ({
        ...r,
        score: r.preRegistrations + r.jobSeekers * 2 + r.trainings * 2,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [scopedPR, scopedJS, scopedTR]);

  const counselorRank = useMemo<CounselorRank[]>(() => {
    const m = new Map<string, CounselorRank>();

    const g = (n?: string | null) => {
      const key = (n || 'N/A').trim();
      if (!m.has(key)) {
        m.set(key, {
          name: key,
          portfolio: 0,
          interviews: 0,
          trainings: 0,
          preRegistrations: 0,
          score: 0,
        });
      }
      return m.get(key)!;
    };

    scopedPR.forEach((p) => g(p.counselorName).preRegistrations++);
    scopedJS.forEach((j) => g(j.assignedAgentName).portfolio++);
    interviews.forEach((i: any) => g(i.agentName).interviews++);
    trainings.forEach((t) => g(t.trainerName).trainings++);

    return Array.from(m.values())
      .filter((x) => x.name && x.name !== 'N/A')
      .map((x) => ({
        ...x,
        score: x.portfolio * 2 + x.interviews * 3 + x.trainings * 2 + x.preRegistrations,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [scopedPR, scopedJS, interviews, trainings]);

  const partnerRank = useMemo<PartnerRank[]>(
    () =>
      [...companies]
        .map((c) => ({
          name: c.name,
          city: c.city,
          interviews: Number((c as any).totalInterviews ?? 0),
          hires: Number((c as any).totalHires ?? 0),
          score: Number((c as any).totalInterviews ?? 0) + Number((c as any).totalHires ?? 0) * 3,
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5),
    [companies]
  );

  const recentInterviews = useMemo(
    () =>
      [...interviews]
        .sort((a, b) => new Date((b as any).interviewDate ?? 0).getTime() - new Date((a as any).interviewDate ?? 0).getTime())
        .slice(0, 5),
    [interviews]
  );

  const recentTrainings = useMemo(
    () =>
      [...scopedTR]
        .sort((a, b) => new Date((b as any).startDate ?? 0).getTime() - new Date((a as any).startDate ?? 0).getTime())
        .slice(0, 5),
    [scopedTR]
  );

  const companySegments = useMemo(
    () => [
      { color: T.violet, label: 'Stratégique', value: companies.filter((c) => up((c as any).status) === 'STRATEGIC_PARTNER').length },
      { color: T.green, label: 'Actif', value: companies.filter((c) => up((c as any).status) === 'ACTIVE_PARTNER').length },
      { color: T.gold, label: 'Prospect', value: companies.filter((c) => up((c as any).status) === 'PROSPECT').length },
      { color: T.red, label: 'Suspendu', value: companies.filter((c) => up((c as any).status) === 'SUSPENDED').length },
      { color: T.pink, label: 'Faible coop.', value: companies.filter((c) => up((c as any).status) === 'LOW_COOPERATION').length },
    ],
    [companies]
  );

  const totalCounsel = counselorRank.reduce((s, x) => s + x.score, 0);
  const totalAgency = agencyRank.reduce((s, x) => s + x.score, 0);
  const totalPartner = partnerRank.reduce((s, x) => s + x.score, 0);

  const topCounsel = counselorRank[0];
  const topAgency = agencyRank[0];

  const rankColors = [T.gold, T.accent, T.violet, T.teal, T.textSoft];

  return (
    <View style={ss.root}>
      <View style={ss.bgOrb1} />
      <View style={ss.bgOrb2} />
      <View style={ss.bgGrid} />

      <AppHeader
        title={roleTitle(session?.role)}
        subtitle="PNPE · GABON · SYSTÈME DE PILOTAGE"
        rightLabel="Menu"
        onRightPress={() => navigation.openDrawer()}
      />

      <ScrollView
        contentContainerStyle={ss.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={T.accent} />}
      >
        <View style={ss.pageShell}>
          <GlassPanel style={ss.heroCard} accent={T.accent}>
            <View style={ss.heroTop}>
              <View style={ss.heroLeft}>
                <View style={ss.heroIconMain}>
                  <MaterialCommunityIcons name="view-dashboard" size={18} color={T.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={ss.heroEyebrow}>PNPE · HUB NATIONAL · DASHBOARD EXÉCUTIF</Text>
                  <Text style={ss.heroTitle}>
                    {isExec ? 'Command Center DG' : isManager ? 'Vision agence' : 'Pilotage opérationnel'}
                  </Text>
                  <Text style={ss.heroSub}>
                    {session?.fullName ?? '—'} · {session?.agencyName ?? '—'}
                  </Text>
                </View>
              </View>

              <TouchableOpacity style={ss.refreshBtn} onPress={onRefresh} activeOpacity={0.8}>
                <Feather name="refresh-cw" size={14} color={T.accent} />
              </TouchableOpacity>
            </View>

            <View style={ss.heroStatsRow}>
              <HeroMiniStat icon="briefcase-outline" value={K.js} label="Demandeurs" color={T.green} />
              <HeroMiniStat icon="document-text-outline" value={K.pr} label="Préinscriptions" color={T.gold} />
              <HeroMiniStat icon="chatbubble-ellipses-outline" value={K.iv} label="Entretiens" color={T.accent} />
              <HeroMiniStat icon="ribbon-outline" value={K.pl} label="Placements" color={T.violet} />
            </View>
          </GlassPanel>

          {warning ? (
            <GlassPanel style={ss.warningCard} accent={T.gold}>
              <View style={ss.warningInner}>
                <Ionicons name="warning-outline" size={14} color={T.gold} />
                <Text style={ss.warningText}>{warning}</Text>
              </View>
            </GlassPanel>
          ) : null}

          {loading ? (
            <View style={ss.loaderWrap}>
              <ActivityIndicator size="large" color={T.accent} />
              <Text style={ss.loaderText}>Chargement du cockpit opérationnel…</Text>
            </View>
          ) : (
            <>
              <View style={ss.compactGrid}>
                <GlassPanel style={ss.cardSmall} accent={T.green}>
                  <SectionHeader icon="apps-outline" title="KPI" />
                  <View style={ss.kpiGrid}>
                    <KPI value={fmt(K.js)} label="Demandeurs" sub="Portefeuille actif" color={T.green} />
                    <KPI value={fmt(K.pr)} label="Préinscriptions" sub="Flux entrants" color={T.gold} />
                    <KPI value={fmt(K.iv)} label="Entretiens" sub="Cycle entreprise" color={T.accent} />
                    <KPI value={fmt(K.pl)} label="Placements" sub="Insertions" color={T.violet} />
                    <KPI value={fmt(K.tr)} label="Formations" sub="En cours" color={T.pink} />
                    <KPI value={fmt(K.co)} label="Entreprises" sub="Partenaires" color={T.teal} />
                  </View>
                </GlassPanel>

                <GlassPanel style={ss.cardSmall} accent={T.accent}>
                  <SectionHeader icon="speedometer-outline" title="Performance" />
                  <View style={ss.gaugeRow}>
                    <ArcGauge value={pipe.treated} max={Math.max(1, pipe.tot)} color={T.green} label="Traitées" />
                    <ArcGauge value={pipe.plannedI} max={Math.max(1, K.iv)} color={T.accent} label="Planifiés" />
                    <ArcGauge value={pipe.activeT} max={Math.max(1, K.tr)} color={T.violet} label="Formations" />
                    <ArcGauge value={pipe.confP} max={Math.max(1, K.pl)} color={T.teal} label="Confirmés" />
                  </View>
                </GlassPanel>

                <GlassPanel style={ss.cardSmall} accent={T.violet}>
                  <SectionHeader icon="trophy-outline" title="Leaders" />
                  <View style={ss.leaderStack}>
                    <View style={ss.leaderItem}>
                      <Text style={ss.leaderCaption}>Meilleur conseiller</Text>
                      <Text style={ss.leaderName}>{topCounsel?.name ?? 'Non disponible'}</Text>
                      <Text style={ss.leaderMeta}>
                        {topCounsel
                          ? `${topCounsel.portfolio} dossiers · ${topCounsel.interviews} entretiens · ${topCounsel.trainings} formations`
                          : 'Aucune donnée'}
                      </Text>
                    </View>
                    <View style={ss.leaderItem}>
                      <Text style={ss.leaderCaption}>Agence dominante</Text>
                      <Text style={ss.leaderName}>{topAgency?.name ?? 'Non disponible'}</Text>
                      <Text style={ss.leaderMeta}>
                        {topAgency
                          ? `${topAgency.jobSeekers} demandeurs · ${topAgency.preRegistrations} préinscriptions`
                          : 'Aucune donnée'}
                      </Text>
                    </View>
                  </View>
                </GlassPanel>

                <GlassPanel style={ss.cardMedium} accent={T.gold}>
                  <SectionHeader
                    icon="business-outline"
                    title="Classement agences"
                    right={
                      <TouchableOpacity onPress={() => navigation.navigate('Préinscriptions')}>
                        <Text style={ss.linkText}>Voir →</Text>
                      </TouchableOpacity>
                    }
                  />
                  {agencyRank.length === 0 ? (
                    <Text style={ss.emptyText}>Aucune agence classable.</Text>
                  ) : (
                    agencyRank.map((r, i) => (
                      <RankRow
                        key={i}
                        rank={i + 1}
                        title={r.name}
                        sub={`${r.jobSeekers} demandeurs · ${r.preRegistrations} préinscriptions`}
                        score={r.score}
                        total={totalAgency}
                        color={rankColors[i] ?? T.textSoft}
                      />
                    ))
                  )}
                </GlassPanel>

                <GlassPanel style={ss.cardMedium} accent={T.teal}>
                  <SectionHeader
                    icon="people-outline"
                    title="Classement conseillers"
                    right={
                      <TouchableOpacity onPress={() => navigation.navigate('Demandeurs')}>
                        <Text style={ss.linkText}>Voir →</Text>
                      </TouchableOpacity>
                    }
                  />
                  {counselorRank.length === 0 ? (
                    <Text style={ss.emptyText}>Aucun conseiller classable.</Text>
                  ) : (
                    counselorRank.map((r, i) => (
                      <RankRow
                        key={i}
                        rank={i + 1}
                        title={r.name}
                        sub={`${r.portfolio} cas · ${r.interviews} entretiens · ${r.trainings} formations`}
                        score={r.score}
                        total={totalCounsel}
                        color={rankColors[i] ?? T.textSoft}
                      />
                    ))
                  )}
                </GlassPanel>

                <GlassPanel style={ss.cardMedium} accent={T.accent}>
                  <SectionHeader
                    icon="star-outline"
                    title="Entreprises partenaires"
                    right={
                      <TouchableOpacity onPress={() => navigation.navigate('Entreprises')}>
                        <Text style={ss.linkText}>Voir →</Text>
                      </TouchableOpacity>
                    }
                  />
                  {partnerRank.length === 0 ? (
                    <Text style={ss.emptyText}>Aucune entreprise disponible.</Text>
                  ) : (
                    partnerRank.map((r, i) => (
                      <RankRow
                        key={i}
                        rank={i + 1}
                        title={r.name}
                        sub={`${r.city ?? '—'} · ${r.interviews} entretiens · ${r.hires} recrutements`}
                        score={r.score}
                        total={totalPartner}
                        color={rankColors[i] ?? T.textSoft}
                      />
                    ))
                  )}
                </GlassPanel>

                <GlassPanel style={ss.cardMedium} accent={T.pink}>
                  <SectionHeader
                    icon="chatbubble-ellipses-outline"
                    title="Flux récent entretiens"
                    right={
                      <TouchableOpacity onPress={() => navigation.navigate('Entretiens')}>
                        <Text style={ss.linkText}>Voir →</Text>
                      </TouchableOpacity>
                    }
                  />
                  {recentInterviews.length === 0 ? (
                    <Text style={ss.emptyText}>Aucun entretien récent.</Text>
                  ) : (
                    recentInterviews.map((item: any, i) => (
                      <ActivityRow
                        key={i}
                        title={item.jobSeekerName ?? 'Demandeur'}
                        sub={`${item.companyName ?? '—'} · ${item.jobTitle ?? '—'}`}
                        status={item.status ?? ''}
                        date={fmtDate(item.interviewDate)}
                      />
                    ))
                  )}
                </GlassPanel>

                <GlassPanel style={ss.cardMedium} accent={T.violet}>
                  <SectionHeader
                    icon="school-outline"
                    title="Flux récent formations"
                    right={
                      <TouchableOpacity onPress={() => navigation.navigate('Formations')}>
                        <Text style={ss.linkText}>Voir →</Text>
                      </TouchableOpacity>
                    }
                  />
                  {recentTrainings.length === 0 ? (
                    <Text style={ss.emptyText}>Aucune formation récente.</Text>
                  ) : (
                    recentTrainings.map((item: any, i) => (
                      <ActivityRow
                        key={i}
                        title={item.title}
                        sub={`${item.trainerName ?? '—'} · ${item.agencyName ?? '—'}`}
                        status={item.status ?? ''}
                        date={fmtDate(item.startDate)}
                      />
                    ))
                  )}
                </GlassPanel>

                <GlassPanel style={ss.cardSmall} accent={T.accent}>
                  <SectionHeader icon="bar-chart-outline" title="Volume entretiens" />
                  <MiniBars
                    color={T.accent}
                    data={partnerRank.map((p) => ({
                      label: (p.name.split(' ')[0] ?? p.name).slice(0, 12),
                      value: p.interviews,
                    }))}
                  />
                </GlassPanel>

                <GlassPanel style={ss.cardSmall} accent={T.green}>
                  <SectionHeader icon="pie-chart-outline" title="Répartition entreprises" />
                  <View style={ss.donutWrap}>
                    <DonutChart segments={companySegments} />
                    <View style={ss.legendWrap}>
                      {companySegments.map((seg, i) => (
                        <View key={i} style={ss.legendRow}>
                          <View style={[ss.legendDot, { backgroundColor: seg.color }]} />
                          <Text style={ss.legendLabel}>{seg.label}</Text>
                          <Text style={[ss.legendValue, { color: seg.color }]}>{seg.value}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                </GlassPanel>

                <GlassPanel style={ss.cardSmall} accent={T.gold}>
                  <SectionHeader icon="git-branch-outline" title="Pipeline opérationnel" />
                  <View style={ss.pipelineList}>
                    <View style={ss.pipelineItem}>
                      <Text style={ss.pipelineLabel}>Total préinscriptions</Text>
                      <Text style={[ss.pipelineValue, { color: T.white }]}>{pipe.tot}</Text>
                    </View>
                    <View style={ss.pipelineItem}>
                      <Text style={ss.pipelineLabel}>En attente</Text>
                      <Text style={[ss.pipelineValue, { color: T.gold }]}>{pipe.pending}</Text>
                    </View>
                    <View style={ss.pipelineItem}>
                      <Text style={ss.pipelineLabel}>Prêtes conseiller</Text>
                      <Text style={[ss.pipelineValue, { color: T.accent }]}>{pipe.ready}</Text>
                    </View>
                    <View style={ss.pipelineItem}>
                      <Text style={ss.pipelineLabel}>Traitées</Text>
                      <Text style={[ss.pipelineValue, { color: T.green }]}>{pipe.treated}</Text>
                    </View>
                    <View style={ss.pipelineItem}>
                      <Text style={ss.pipelineLabel}>Entretiens planifiés</Text>
                      <Text style={[ss.pipelineValue, { color: T.teal }]}>{pipe.plannedI}</Text>
                    </View>
                    <View style={ss.pipelineItem}>
                      <Text style={ss.pipelineLabel}>Recrutements</Text>
                      <Text style={[ss.pipelineValue, { color: T.violet }]}>{pipe.hiredI}</Text>
                    </View>
                  </View>
                </GlassPanel>

                <GlassPanel style={ss.cardWide} accent={T.accent}>
                  <SectionHeader icon="grid-outline" title="Navigation rapide" />
                  <View style={ss.quickGrid}>
                    <QuickBtn
                      icon="document-text-outline"
                      label="Préinscriptions"
                      color={T.gold}
                      onPress={() => navigation.navigate('Préinscriptions')}
                    />
                    <QuickBtn
                      icon="briefcase-outline"
                      label="Demandeurs"
                      color={T.green}
                      onPress={() => navigation.navigate('Demandeurs')}
                    />
                    <QuickBtn
                      icon="business-outline"
                      label="Entreprises"
                      color={T.teal}
                      onPress={() => navigation.navigate('Entreprises')}
                    />
                    <QuickBtn
                      icon="chatbubble-ellipses-outline"
                      label="Entretiens"
                      color={T.accent}
                      onPress={() => navigation.navigate('Entretiens')}
                    />
                    <QuickBtn
                      icon="school-outline"
                      label="Formations"
                      color={T.violet}
                      onPress={() => navigation.navigate('Formations')}
                    />
                    <QuickBtn
                      icon="ribbon-outline"
                      label="Placements"
                      color={T.pink}
                      onPress={() => navigation.navigate('Placements')}
                    />
                  </View>
                </GlassPanel>
              </View>

              <View style={ss.footer}>
                <Text style={ss.footerText}>PNPE · GABON · Cockpit analytique 2026</Text>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const ss = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: T.bg,
  },

  bgOrb1: {
    position: 'absolute',
    top: -120,
    right: -70,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(37,198,255,0.11)',
  },
  bgOrb2: {
    position: 'absolute',
    bottom: -100,
    left: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(140,108,255,0.10)',
  },
  bgGrid: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.08,
    backgroundColor: 'transparent',
  },

  scroll: {
    paddingHorizontal: 12,
    paddingBottom: 42,
  },

  pageShell: {
    width: '100%',
    maxWidth: 1580,
    alignSelf: 'center',
    paddingTop: 8,
    paddingBottom: 24,
  },

  heroCard: {
    minHeight: 158,
  },

  compactGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 14,
    marginTop: 14,
  },

  glassPanel: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 24,
    backgroundColor: T.glass,
    borderWidth: 1,
    borderColor: T.line,
    padding: 16,
    shadowColor: T.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 22,
    elevation: 10,
    backdropFilter: 'blur(12px)',
  } as any,

  glowA: {
    position: 'absolute',
    top: -26,
    right: -20,
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(88,225,255,0.06)',
  },
  glowB: {
    position: 'absolute',
    bottom: -36,
    left: -24,
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(140,108,255,0.05)',
  },
  panelAccent: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: 2,
    borderRadius: 999,
    opacity: 0.95,
  },

  cardSmall: {
    width: IS_XL ? '32.4%' : IS_LG ? '48.8%' : '100%',
    minWidth: 300,
  },
  cardMedium: {
    width: IS_XL ? '32.4%' : IS_LG ? '48.8%' : '100%',
    minWidth: 300,
  },
  cardWide: {
    width: IS_XL ? '65.8%' : IS_LG ? '100%' : '100%',
    minWidth: 300,
  },

  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  heroLeft: {
    flexDirection: 'row',
    gap: 12,
    flex: 1,
  },
  heroIconMain: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(37,198,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(37,198,255,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEyebrow: {
    color: T.accent,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    marginBottom: 5,
  },
  heroTitle: {
    color: T.white,
    fontSize: 21,
    fontWeight: '800',
    marginBottom: 4,
  },
  heroSub: {
    color: T.textSoft,
    fontSize: 12,
    lineHeight: 17,
  },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: T.line,
    alignItems: 'center',
    justifyContent: 'center',
  },

  heroStatsRow: {
    marginTop: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  heroMiniStat: {
    minWidth: 155,
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: T.glass2,
    borderWidth: 1,
  },
  heroMiniIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroMiniValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  heroMiniLabel: {
    color: T.textSoft,
    fontSize: 11,
    marginTop: 2,
  },

  warningCard: {
    marginTop: 12,
  },
  warningInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  warningText: {
    color: T.gold,
    fontSize: 12,
    flex: 1,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: 'rgba(37,198,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    color: T.text,
    flex: 1,
    fontSize: 11,
    letterSpacing: 1,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  linkText: {
    color: T.accent,
    fontSize: 11,
    fontWeight: '700',
  },

  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: IS_MD ? '31.8%' : '48%',
    minWidth: 120,
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    backgroundColor: T.glass3,
    overflow: 'hidden',
  },
  kpiGlow: {
    position: 'absolute',
    top: -18,
    right: -10,
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 2,
  },
  kpiLabel: {
    color: T.text,
    fontSize: 11,
    fontWeight: '700',
  },
  kpiSub: {
    color: T.textSoft,
    fontSize: 10,
    marginTop: 3,
  },

  gaugeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 4,
  },
  gaugeBox: {
    alignItems: 'center',
    width: '23%',
    minWidth: 84,
  },
  gaugeLabel: {
    marginTop: -2,
    fontSize: 9.5,
    fontWeight: '700',
  },

  leaderStack: {
    gap: 10,
  },
  leaderItem: {
    borderRadius: 18,
    backgroundColor: T.glass2,
    borderWidth: 1,
    borderColor: T.line,
    padding: 12,
  },
  leaderCaption: {
    color: T.textMuted,
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 5,
  },
  leaderName: {
    color: T.white,
    fontSize: 15,
    fontWeight: '800',
  },
  leaderMeta: {
    color: T.textSoft,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },

  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  rankTitle: {
    color: T.text,
    fontSize: 13,
    fontWeight: '700',
  },
  rankSub: {
    color: T.textSoft,
    fontSize: 10.5,
    marginTop: 2,
  },
  rankTrack: {
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginTop: 6,
    overflow: 'hidden',
  },
  rankFill: {
    height: 4,
    borderRadius: 999,
  },
  rankRight: {
    alignItems: 'flex-end',
    minWidth: 44,
  },
  rankScore: {
    fontSize: 13,
    fontWeight: '800',
  },
  rankPct: {
    color: T.textMuted,
    fontSize: 9.5,
  },

  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  activityDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  activityTitle: {
    color: T.text,
    fontSize: 13,
    fontWeight: '700',
  },
  activitySub: {
    color: T.textSoft,
    fontSize: 10.5,
    marginTop: 2,
  },
  activityRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  statusChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusChipText: {
    fontSize: 10,
    fontWeight: '700',
  },
  activityDate: {
    color: T.textMuted,
    fontSize: 9.5,
  },

  donutWrap: {
    flexDirection: IS_MD ? 'row' : 'column',
    alignItems: 'center',
    gap: 16,
  },
  legendWrap: {
    flex: 1,
    gap: 7,
    width: '100%',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  legendLabel: {
    color: T.textSoft,
    fontSize: 11,
    flex: 1,
  },
  legendValue: {
    fontSize: 11,
    fontWeight: '800',
  },

  pipelineList: {
    gap: 10,
  },
  pipelineItem: {
    borderRadius: 16,
    backgroundColor: T.glass2,
    borderWidth: 1,
    borderColor: T.line,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pipelineLabel: {
    color: T.textSoft,
    fontSize: 11,
  },
  pipelineValue: {
    fontSize: 15,
    fontWeight: '800',
  },

  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickBtn: {
    width: IS_MD ? '31.9%' : '48.5%',
    minWidth: 160,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 18,
    backgroundColor: T.glass2,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  quickIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    flex: 1,
    color: T.text,
    fontSize: 12.5,
    fontWeight: '700',
  },

  emptyText: {
    color: T.textMuted,
    fontSize: 12,
    paddingVertical: 10,
  },

  loaderWrap: {
    paddingVertical: 60,
    alignItems: 'center',
    gap: 12,
  },
  loaderText: {
    color: T.textSoft,
    fontSize: 12,
  },

  footer: {
    alignItems: 'center',
    paddingTop: 18,
  },
  footerText: {
    color: T.textMuted,
    fontSize: 10,
    letterSpacing: 0.6,
  },
});