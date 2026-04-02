import React, { useEffect, useMemo, useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import AppHeader from '../components/AppHeader';
import {
  createPublicPreRegistration,
  fetchPublicAvailablePreRegistrationSlots,
} from '../api/preRegistrations';
import { uploadDocument } from '../api/documents';

type SelectedDocument = {
  id: string;
  uri: string;
  name: string;
  mimeType?: string;
  file?: File;
  documentType: string;
  side: string;
  label: string;
  documentNumber: string;
};

type SkillSuggestion = {
  value: string;
  label: string;
  family: string;
  summary: string;
};

type CreatedPreRegistration = {
  id: number;
  requestNumber: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  email?: string | null;
  city?: string | null;
  primarySkill?: string | null;
  appointmentAt?: string | null;
};

type AppointmentSlot = {
  id: string;
  label: string;
  value: string;
  isoDateTime: string;
};

type AppointmentDay = {
  id: string;
  label: string;
  isoDate: string;
  weekday: string;
};

const DOCUMENT_TYPES = [
  { value: 'CV', label: 'CV' },
  { value: 'COVER_LETTER', label: 'Lettre de motivation' },
  { value: 'CNI', label: 'Carte nationale d’identité' },
  { value: 'CNIE', label: 'Carte nationale d’identité électronique' },
  { value: 'PASSPORT', label: 'Passeport' },
  { value: 'CARTE_DE_SEJOUR', label: 'Carte de séjour' },
  { value: 'PERMIS_DE_CONDUIRE', label: 'Permis de conduire' },
  { value: 'ATTESTATION_NIP', label: 'Attestation NIP' },
  { value: 'NIF', label: 'NIF' },
  { value: 'ACTE_DE_NAISSANCE', label: 'Acte de naissance' },
  { value: 'DIPLOME', label: 'Diplôme' },
  { value: 'CERTIFICAT', label: 'Certificat' },
  { value: 'ATTESTATION', label: 'Attestation' },
  { value: 'PHOTO_IDENTITE', label: 'Photo d’identité' },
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

const SKILL_SUGGESTIONS: SkillSuggestion[] = [
  {
    value: 'INFORMATIQUE',
    label: 'Informatique',
    family: 'Numérique',
    summary:
      "Je souhaite évoluer dans le domaine de l’informatique en mettant à profit mes compétences techniques, mon sens de l’analyse et ma capacité d’adaptation. Mon objectif est d’intégrer une structure où je pourrai contribuer à la maintenance, au support, au développement ou à la gestion d’outils numériques, tout en renforçant progressivement mon expérience professionnelle.",
  },
  {
    value: 'COMPTABILITE',
    label: 'Comptabilité',
    family: 'Gestion',
    summary:
      "Je souhaite construire un parcours professionnel stable dans le domaine de la comptabilité et de la gestion. Mon objectif est d’intégrer une organisation où je pourrai participer au suivi financier, à la tenue des comptes, au classement administratif et à l’appui aux opérations de gestion, tout en développant mes compétences dans un cadre professionnel structuré.",
  },
  {
    value: 'SECRETARIAT',
    label: 'Secrétariat',
    family: 'Administration',
    summary:
      "Je souhaite exercer dans le domaine du secrétariat et de l’assistance administrative en valorisant mon sens de l’organisation, ma rigueur et ma capacité à gérer les tâches administratives. Mon objectif est d’occuper un poste me permettant d’assurer l’accueil, le suivi documentaire, la saisie, la planification et l’appui quotidien au fonctionnement d’un service.",
  },
  {
    value: 'LOGISTIQUE',
    label: 'Logistique',
    family: 'Transport et chaîne d’approvisionnement',
    summary:
      "Je souhaite développer mon parcours dans le domaine de la logistique en contribuant à l’organisation des flux, à la gestion des stocks, à la préparation des livraisons et au suivi opérationnel. Mon objectif est d’intégrer une structure où je pourrai participer efficacement à la coordination logistique et renforcer mes compétences sur le terrain.",
  },
  {
    value: 'MECANIQUE',
    label: 'Mécanique',
    family: 'Technique',
    summary:
      "Je souhaite exercer dans le domaine de la mécanique afin de mettre en valeur mes aptitudes techniques, mon sens de l’observation et ma capacité à intervenir sur des équipements ou véhicules. Mon objectif est de rejoindre une structure où je pourrai contribuer à l’entretien, au diagnostic et aux réparations, tout en perfectionnant mon savoir-faire professionnel.",
  },
  {
    value: 'ELECTRICITE',
    label: 'Électricité',
    family: 'Technique',
    summary:
      "Je souhaite évoluer dans le domaine de l’électricité en participant à l’installation, au contrôle, à la maintenance et à la sécurisation des équipements électriques. Mon objectif est d’intégrer une structure sérieuse dans laquelle je pourrai appliquer mes connaissances, gagner en expérience et contribuer à des interventions utiles et fiables.",
  },
  {
    value: 'BATIMENT',
    label: 'Bâtiment',
    family: 'Construction',
    summary:
      "Je souhaite travailler dans le secteur du bâtiment et contribuer à des activités liées à la construction, à la rénovation et à l’entretien des infrastructures. Mon objectif est d’intégrer une équipe professionnelle où je pourrai valoriser mon sérieux, apprendre davantage sur les métiers du chantier et développer durablement mon expérience.",
  },
  {
    value: 'RESSOURCES_HUMAINES',
    label: 'Ressources humaines',
    family: 'Administration et gestion',
    summary:
      "Je souhaite évoluer dans le domaine des ressources humaines en apportant mon sens du relationnel, de l’écoute et de l’organisation. Mon objectif est de rejoindre une structure où je pourrai participer à la gestion administrative du personnel, au suivi des dossiers et à l’accompagnement des collaborateurs dans un cadre professionnel rigoureux.",
  },
  {
    value: 'MARKETING',
    label: 'Marketing',
    family: 'Communication et commerce',
    summary:
      "Je souhaite construire mon parcours dans le domaine du marketing en participant à la valorisation des produits, des services et de l’image d’une organisation. Mon objectif est de mettre à profit ma créativité, mon sens de l’analyse et ma compréhension des besoins du public pour contribuer au développement commercial et à la visibilité d’une structure.",
  },
  {
    value: 'COMMUNICATION',
    label: 'Communication',
    family: 'Communication',
    summary:
      "Je souhaite évoluer dans le domaine de la communication afin de contribuer à la diffusion d’informations, à la valorisation de l’image d’une organisation et au renforcement de sa visibilité. Mon objectif est d’intégrer un environnement professionnel où je pourrai mobiliser mes capacités rédactionnelles, relationnelles et organisationnelles.",
  },
  {
    value: 'COMMERCE',
    label: 'Commerce',
    family: 'Vente',
    summary:
      "Je souhaite travailler dans le domaine du commerce et de la vente en mettant à profit mon sens du contact, mon dynamisme et ma capacité à comprendre les besoins des clients. Mon objectif est d’intégrer une structure où je pourrai contribuer au développement de l’activité commerciale, à la fidélisation de la clientèle et à l’atteinte des objectifs.",
  },
  {
    value: 'VENTE',
    label: 'Vente',
    family: 'Distribution',
    summary:
      "Je souhaite développer mon expérience dans le domaine de la vente en occupant un poste qui me permettra d’assurer l’accueil, le conseil, la promotion de produits ou de services ainsi que le suivi de la relation client. Mon objectif est de rejoindre une structure dynamique dans laquelle je pourrai évoluer de manière stable et professionnelle.",
  },
  {
    value: 'CUISINE',
    label: 'Cuisine',
    family: 'Restauration',
    summary:
      "Je souhaite exercer dans le domaine de la cuisine et de la restauration afin de mettre à profit ma motivation, mon sens de l’hygiène et ma capacité à travailler en équipe. Mon objectif est d’intégrer une structure où je pourrai participer à la préparation des repas, à l’organisation en cuisine et à la qualité du service.",
  },
  {
    value: 'HOTELLERIE',
    label: 'Hôtellerie',
    family: 'Services',
    summary:
      "Je souhaite construire une carrière dans le domaine de l’hôtellerie en valorisant mon sens de l’accueil, de la présentation et du service. Mon objectif est d’intégrer un établissement dans lequel je pourrai contribuer à la qualité de l’expérience client, au bon fonctionnement des services et au respect des standards professionnels.",
  },
  {
    value: 'NETTOYAGE',
    label: 'Nettoyage / Entretien',
    family: 'Services',
    summary:
      "Je souhaite travailler dans le domaine du nettoyage et de l’entretien en mettant à profit mon sérieux, ma rigueur et ma capacité à respecter les consignes. Mon objectif est d’intégrer une structure où je pourrai contribuer à la propreté, à l’hygiène et au bon entretien des espaces professionnels ou collectifs.",
  },
  {
    value: 'SECURITE',
    label: 'Sécurité',
    family: 'Protection',
    summary:
      "Je souhaite évoluer dans le domaine de la sécurité en participant à la protection des personnes, des biens et des espaces. Mon objectif est d’intégrer une structure où je pourrai mettre à profit ma vigilance, mon sens des responsabilités et ma discipline, tout en consolidant mon expérience professionnelle dans ce secteur.",
  },
  {
    value: 'CHAUFFEUR',
    label: 'Chauffeur / Conduite',
    family: 'Transport',
    summary:
      "Je souhaite exercer dans le domaine de la conduite et du transport en mettant à profit ma prudence, mon sens des responsabilités et ma connaissance du terrain. Mon objectif est d’intégrer une structure où je pourrai assurer des déplacements fiables, respecter les règles de sécurité et contribuer à la qualité du service rendu.",
  },
  {
    value: 'SANTE',
    label: 'Santé / Assistance',
    family: 'Santé',
    summary:
      "Je souhaite construire mon parcours dans le domaine de la santé et de l’assistance en mettant à profit mon sens de l’écoute, ma disponibilité et mon engagement au service des autres. Mon objectif est d’intégrer une structure où je pourrai contribuer à l’accueil, à l’accompagnement ou au soutien des usagers dans un cadre professionnel organisé.",
  },
  {
    value: 'AGRICULTURE',
    label: 'Agriculture',
    family: 'Production',
    summary:
      "Je souhaite évoluer dans le domaine de l’agriculture en participant activement aux activités de production, d’entretien et de valorisation des ressources agricoles. Mon objectif est d’intégrer une structure ou un projet où je pourrai mettre à profit mon sérieux, mon endurance et ma motivation pour développer une expérience stable et utile.",
  },
  {
    value: 'PEINTURE',
    label: 'Peinture',
    family: 'Bâtiment et finition',
    summary:
      "Je souhaite travailler dans le domaine de la peinture et de la finition en mettant à profit mon application, ma précision et ma capacité à respecter les consignes techniques. Mon objectif est de rejoindre une structure dans laquelle je pourrai contribuer à des travaux de qualité et renforcer progressivement mon expérience professionnelle.",
  },
  {
    value: 'COIFFURE',
    label: 'Coiffure / Esthétique',
    family: 'Beauté',
    summary:
      "Je souhaite développer mon activité ou mon parcours dans le domaine de la coiffure et de l’esthétique en mettant à profit mon sens du service, ma créativité et ma relation avec la clientèle. Mon objectif est d’évoluer dans un cadre professionnel où je pourrai offrir des prestations de qualité et développer mes compétences.",
  },
];

function normalizeError(error: any): string {
  if (!error) return 'Une erreur inconnue est survenue.';
  if (typeof error === 'string') return error;
  if (error?.message) return error.message;
  if (typeof error?.response?.data === 'string') return error.response.data;
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.response?.data?.error) return error.response.data.error;
  if (error?.response?.data?.details) return error.response.data.details;
  return 'Impossible de terminer l’opération.';
}

function buildDocumentNumber(documentType: string, index: number) {
  const year = new Date().getFullYear();
  const safeType = (documentType || 'AUTRE').replace(/[^A-Z]/g, '').slice(0, 6) || 'AUTRE';
  const serial = String(index + 1).padStart(3, '0');
  return `${safeType}-${year}-${serial}`;
}

function resolveDefaultSide(documentType: string) {
  if (documentType === 'CNI' || documentType === 'CNIE' || documentType === 'PERMIS_DE_CONDUIRE') {
    return 'RECTO_VERSO';
  }
  if (
    documentType === 'CV' ||
    documentType === 'DIPLOME' ||
    documentType === 'CERTIFICAT' ||
    documentType === 'ATTESTATION' ||
    documentType === 'COVER_LETTER'
  ) {
    return 'FULL';
  }
  return 'NOT_APPLICABLE';
}

function resolveAutoLabel(name: string, type: string) {
  const found = DOCUMENT_TYPES.find((item) => item.value === type);
  if (!name?.trim()) {
    return found?.label || 'Document';
  }
  if (found?.label && !name.toLowerCase().includes(found.label.toLowerCase())) {
    return `${found.label} - ${name}`;
  }
  return name;
}

function pad2(value: number) {
  return String(value).padStart(2, '0');
}

function formatHumanDate(date: Date) {
  return date.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function formatShortDate(date: Date) {
  return date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatTicketDateTime(isoDateTime?: string | null) {
  if (!isoDateTime) return { dateLabel: '—', timeLabel: '—' };
  const date = new Date(isoDateTime);
  return {
    dateLabel: formatHumanDate(date),
    timeLabel: `${pad2(date.getHours())}:${pad2(date.getMinutes())}`,
  };
}

function buildAvailableAppointmentDays(daysToGenerate = 15): AppointmentDay[] {
  const days: AppointmentDay[] = [];
  const current = new Date();
  current.setHours(0, 0, 0, 0);

  let cursor = 0;

  while (days.length < daysToGenerate && cursor < 45) {
    const candidate = new Date(current);
    candidate.setDate(current.getDate() + cursor);

    const weekDay = candidate.getDay();
    const isBusinessDay = weekDay >= 1 && weekDay <= 5;

    if (isBusinessDay) {
      const isoDate = `${candidate.getFullYear()}-${pad2(candidate.getMonth() + 1)}-${pad2(candidate.getDate())}`;
      days.push({
        id: isoDate,
        isoDate,
        weekday: candidate.toLocaleDateString('fr-FR', { weekday: 'long' }),
        label: formatHumanDate(candidate),
      });
    }

    cursor += 1;
  }

  return days;
}

function appointmentReference(requestNumber: string, appointmentAt?: string | null) {
  if (!appointmentAt) {
    return `RDV-${requestNumber}`;
  }

  const date = new Date(appointmentAt);
  const compactDate = `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;
  const compactTime = `${pad2(date.getHours())}${pad2(date.getMinutes())}`;
  return `RDV-${requestNumber}-${compactDate}-${compactTime}`;
}

function buildTicketHtml(createdRegistration: CreatedPreRegistration) {
  const dateInfo = formatTicketDateTime(createdRegistration.appointmentAt);
  const reference = appointmentReference(
    createdRegistration.requestNumber,
    createdRegistration.appointmentAt
  );

  return `
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Ticket de rendez-vous PNPE</title>
        <style>
          body {
            font-family: Arial, Helvetica, sans-serif;
            background: #f3f6fa;
            padding: 24px;
            color: #0f172a;
          }
          .ticket-shell {
            max-width: 860px;
            margin: 0 auto;
          }
          .ticket {
            background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
            border-radius: 24px;
            padding: 30px;
            color: white;
            box-shadow: 0 20px 50px rgba(15, 23, 42, 0.18);
          }
          .eyebrow {
            display: inline-block;
            background: rgba(255,255,255,0.14);
            padding: 8px 14px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 700;
            letter-spacing: .5px;
            margin-bottom: 18px;
          }
          .title {
            font-size: 32px;
            font-weight: 800;
            margin: 0 0 10px 0;
          }
          .subtitle {
            color: #dbeafe;
            line-height: 1.6;
            margin-bottom: 24px;
            font-size: 15px;
          }
          .grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 14px;
            margin-bottom: 18px;
          }
          .card {
            background: rgba(255,255,255,0.08);
            border: 1px solid rgba(255,255,255,0.12);
            border-radius: 16px;
            padding: 16px;
          }
          .label {
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 1px;
            color: #bfdbfe;
            margin-bottom: 8px;
            font-weight: 700;
          }
          .value {
            font-size: 17px;
            font-weight: 800;
            color: #ffffff;
          }
          .banner {
            margin-top: 10px;
            background: #fef3c7;
            color: #7c2d12;
            border-radius: 16px;
            padding: 16px 18px;
            font-size: 14px;
            font-weight: 700;
          }
          .footer {
            margin-top: 24px;
            background: white;
            border-radius: 18px;
            padding: 18px;
            color: #0f172a;
          }
          .footer-title {
            font-size: 15px;
            font-weight: 800;
            margin-bottom: 8px;
          }
          .footer-text {
            line-height: 1.7;
            font-size: 13px;
            color: #334155;
          }
          .reference {
            margin-top: 14px;
            display: inline-block;
            background: #eff6ff;
            color: #1d4ed8;
            padding: 8px 14px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 800;
          }
          .small {
            color: #64748b;
            margin-top: 8px;
            font-size: 12px;
          }
        </style>
      </head>
      <body>
        <div class="ticket-shell">
          <div class="ticket">
            <div class="eyebrow">PNPE • TICKET DE RENDEZ-VOUS</div>
            <div class="title">Convocation de rendez-vous</div>
            <div class="subtitle">
              Ce ticket confirme le rendez-vous réellement choisi et enregistré lors de la préinscription numérique.
            </div>

            <div class="grid">
              <div class="card">
                <div class="label">Demandeur</div>
                <div class="value">${createdRegistration.firstName} ${createdRegistration.lastName}</div>
              </div>
              <div class="card">
                <div class="label">Numéro de demande</div>
                <div class="value">${createdRegistration.requestNumber}</div>
              </div>
              <div class="card">
                <div class="label">Date de rendez-vous</div>
                <div class="value">${dateInfo.dateLabel}</div>
              </div>
              <div class="card">
                <div class="label">Heure</div>
                <div class="value">${dateInfo.timeLabel}</div>
              </div>
              <div class="card">
                <div class="label">Lieu</div>
                <div class="value">PNPE • Accueil et orientation</div>
              </div>
              <div class="card">
                <div class="label">Compétence principale</div>
                <div class="value">${createdRegistration.primarySkill || 'Non renseignée'}</div>
              </div>
            </div>

            <div class="banner">
              Présentez-vous 15 minutes avant l’heure indiquée avec votre pièce d’identité et vos documents utiles.
            </div>

            <div class="footer">
              <div class="footer-title">Informations complémentaires</div>
              <div class="footer-text">
                Votre créneau a été sélectionné depuis les disponibilités renvoyées par le backend PNPE.
                Ce document peut être imprimé ou enregistré en PDF.
              </div>
              <div class="reference">${reference}</div>
              <div class="small">Date d’émission : ${formatShortDate(new Date())}</div>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;
}

async function printOrSaveTicket(createdRegistration: CreatedPreRegistration) {
  const html = buildTicketHtml(createdRegistration);

  if (Platform.OS === 'web') {
    const printWindow = window.open('', '_blank', 'width=1024,height=768');
    if (!printWindow) {
      throw new Error("Impossible d'ouvrir la fenêtre d'impression.");
    }

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();

    setTimeout(() => {
      printWindow.print();
    }, 300);

    return;
  }

  const { uri } = await Print.printToFileAsync({
    html,
    base64: false,
  });

  const available = await Sharing.isAvailableAsync();
  if (!available) {
    Alert.alert('Ticket généré', `Le ticket a été créé : ${uri}`);
    return;
  }

  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: 'Partager ou enregistrer le ticket PNPE',
    UTI: 'com.adobe.pdf',
  });
}

function Section({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>{icon}</View>
        <View style={{ flex: 1 }}>
          <Text style={styles.sectionTitle}>{title}</Text>
          <Text style={styles.sectionSubtitle}>{subtitle}</Text>
        </View>
      </View>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function FieldLabel({
  icon,
  text,
  required = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  required?: boolean;
}) {
  return (
    <View style={styles.fieldLabelRow}>
      <Ionicons name={icon} size={14} color="#334155" />
      <Text style={styles.fieldLabel}>
        {text}
        {required ? ' *' : ''}
      </Text>
    </View>
  );
}

export default function PublicPreRegistrationScreen({ navigation }: any) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [educationLevel, setEducationLevel] = useState('');
  const [primarySkill, setPrimarySkill] = useState('');
  const [projectSummary, setProjectSummary] = useState('');
  const [autonomousOnPortal, setAutonomousOnPortal] = useState(true);
  const [hasRequiredDocuments, setHasRequiredDocuments] = useState(true);

  const [selectedDocuments, setSelectedDocuments] = useState<SelectedDocument[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPicking, setIsPicking] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [summaryTouched, setSummaryTouched] = useState(false);

  const [selectedAppointmentDate, setSelectedAppointmentDate] = useState('');
  const [selectedAppointmentTime, setSelectedAppointmentTime] = useState('');
  const [availableSlots, setAvailableSlots] = useState<AppointmentSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [createdRegistration, setCreatedRegistration] = useState<CreatedPreRegistration | null>(null);
  const [ticketModalVisible, setTicketModalVisible] = useState(false);
  const [printingTicket, setPrintingTicket] = useState(false);

  const appointmentDays = useMemo(() => buildAvailableAppointmentDays(15), []);
  const selectedSkillMeta = useMemo(
    () => SKILL_SUGGESTIONS.find((item) => item.value === primarySkill),
    [primarySkill]
  );

  const isFormValid = useMemo(() => {
    return Boolean(
      firstName.trim() &&
        lastName.trim() &&
        primarySkill.trim() &&
        selectedAppointmentDate &&
        selectedAppointmentTime
    );
  }, [firstName, lastName, primarySkill, selectedAppointmentDate, selectedAppointmentTime]);

  useEffect(() => {
    if (selectedSkillMeta && !summaryTouched) {
      setProjectSummary(selectedSkillMeta.summary);
    }
  }, [selectedSkillMeta, summaryTouched]);

  useEffect(() => {
    if (appointmentDays.length > 0 && !selectedAppointmentDate) {
      setSelectedAppointmentDate(appointmentDays[0].isoDate);
    }
  }, [appointmentDays, selectedAppointmentDate]);

  useEffect(() => {
    const loadSlots = async () => {
      if (!selectedAppointmentDate) {
        setAvailableSlots([]);
        setSelectedAppointmentTime('');
        return;
      }

      try {
        setLoadingSlots(true);
        setSelectedAppointmentTime('');
        const response = await fetchPublicAvailablePreRegistrationSlots(selectedAppointmentDate);

        const mappedSlots: AppointmentSlot[] = (response || []).map((isoDateTime) => {
          const date = new Date(isoDateTime);
          const label = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;

          return {
            id: isoDateTime,
            label,
            value: label,
            isoDateTime,
          };
        });

        setAvailableSlots(mappedSlots);

        if (mappedSlots.length > 0) {
          setSelectedAppointmentTime(mappedSlots[0].value);
        }
      } catch (error: any) {
        setAvailableSlots([]);
        setSelectedAppointmentTime('');
        setFeedback({
          type: 'error',
          message: `Impossible de charger les créneaux disponibles : ${normalizeError(error)}`,
        });
      } finally {
        setLoadingSlots(false);
      }
    };

    loadSlots();
  }, [selectedAppointmentDate]);

  const selectedAppointmentIsoDateTime = useMemo(() => {
    const found = availableSlots.find((slot) => slot.value === selectedAppointmentTime);
    return found?.isoDateTime || null;
  }, [availableSlots, selectedAppointmentTime]);

  const selectedAppointmentDateLabel = useMemo(() => {
    if (!selectedAppointmentIsoDateTime) return '—';
    return formatTicketDateTime(selectedAppointmentIsoDateTime).dateLabel;
  }, [selectedAppointmentIsoDateTime]);

  const pickDocument = async () => {
    setIsPicking(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        multiple: false,
        copyToCacheDirectory: true,
        type: '*/*',
      });

      if (result.canceled) return;

      const asset = result.assets[0];
      const defaultType = 'CV';
      const nextIndex = selectedDocuments.length;

      const newDoc: SelectedDocument = {
        id: `${Date.now()}-${Math.random()}`,
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType ?? 'application/octet-stream',
        file: (asset as any).file,
        documentType: defaultType,
        side: resolveDefaultSide(defaultType),
        label: resolveAutoLabel(asset.name, defaultType),
        documentNumber: buildDocumentNumber(defaultType, nextIndex),
      };

      setSelectedDocuments((prev) => [newDoc, ...prev]);
    } catch (error: any) {
      Alert.alert('Erreur', normalizeError(error));
    } finally {
      setIsPicking(false);
    }
  };

  const updateDocument = (id: string, field: keyof SelectedDocument, value: string) => {
    setSelectedDocuments((prev) =>
      prev.map((doc, index) => {
        if (doc.id !== id) return doc;

        const updated = { ...doc, [field]: value };

        if (field === 'documentType') {
          updated.side = resolveDefaultSide(value);
          updated.label = resolveAutoLabel(doc.name, value);
          updated.documentNumber = buildDocumentNumber(value, index);
        }

        return updated;
      })
    );
  };

  const removeDocument = (id: string) => {
    setSelectedDocuments((prev) => prev.filter((doc) => doc.id !== id));
  };

  const injectSuggestedSummary = () => {
    if (!selectedSkillMeta) {
      Alert.alert('Suggestion indisponible', 'Choisissez d’abord une compétence principale.');
      return;
    }
    setProjectSummary(selectedSkillMeta.summary);
    setSummaryTouched(false);
  };

  const resetForm = () => {
    setFirstName('');
    setLastName('');
    setPhone('');
    setEmail('');
    setCity('');
    setEducationLevel('');
    setPrimarySkill('');
    setProjectSummary('');
    setAutonomousOnPortal(true);
    setHasRequiredDocuments(true);
    setSelectedDocuments([]);
    setFeedback(null);
    setSummaryTouched(false);
    setCreatedRegistration(null);
    setTicketModalVisible(false);
    setPrintingTicket(false);

    if (appointmentDays.length > 0) {
      setSelectedAppointmentDate(appointmentDays[0].isoDate);
    } else {
      setSelectedAppointmentDate('');
    }

    setSelectedAppointmentTime('');
    setAvailableSlots([]);
  };

  const handleSubmit = async () => {
    setFeedback(null);

    if (!firstName.trim() || !lastName.trim()) {
      const message = 'Le prénom et le nom sont obligatoires.';
      setFeedback({ type: 'error', message });
      Alert.alert('Validation impossible', message);
      return;
    }

    if (!primarySkill.trim()) {
      const message = 'Veuillez sélectionner une compétence principale.';
      setFeedback({ type: 'error', message });
      Alert.alert('Validation impossible', message);
      return;
    }

    if (!selectedAppointmentIsoDateTime) {
      const message = 'Veuillez sélectionner une date et une heure disponibles.';
      setFeedback({ type: 'error', message });
      Alert.alert('Validation impossible', message);
      return;
    }

    setIsSubmitting(true);

    try {
      const created = await createPublicPreRegistration({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        city: city.trim() || null,
        educationLevel: educationLevel || null,
        primarySkill: primarySkill.trim() || null,
        autonomousOnPortal,
        hasRequiredDocuments,
        projectSummary: projectSummary.trim() || null,
        welcomeNotes: 'Préinscription effectuée depuis le portail public.',
        registrationChannel: 'HOME',
        appointmentAt: selectedAppointmentIsoDateTime,
      } as any);

      const uploadErrors: string[] = [];
      let uploadedCount = 0;

      for (const doc of selectedDocuments) {
        try {
          await uploadDocument(
            'pre-registration',
            created.id,
            {
              uri: doc.uri,
              name: doc.name,
              type: doc.mimeType,
              file: doc.file,
            },
            {
              documentType: doc.documentType,
              side: doc.side,
              label: doc.label,
              documentNumber: doc.documentNumber,
            }
          );
          uploadedCount += 1;
        } catch (error: any) {
          uploadErrors.push(`${doc.name} : ${normalizeError(error)}`);
        }
      }

      const finalCreatedRegistration: CreatedPreRegistration = {
        id: created.id,
        requestNumber: created.requestNumber,
        firstName: created.firstName || firstName.trim(),
        lastName: created.lastName || lastName.trim(),
        phone: created.phone || phone.trim() || null,
        email: created.email || email.trim() || null,
        city: created.city || city.trim() || null,
        primarySkill: (created as any).primarySkill || primarySkill.trim() || null,
        appointmentAt: (created as any).appointmentAt || selectedAppointmentIsoDateTime,
      };

      setCreatedRegistration(finalCreatedRegistration);
      setTicketModalVisible(true);

      if (uploadErrors.length > 0) {
        const message =
          `Préinscription enregistrée sous le numéro ${created.requestNumber}. ` +
          `Rendez-vous retenu : ${selectedAppointmentDateLabel} à ${selectedAppointmentTime}. ` +
          `Documents envoyés : ${uploadedCount}. ` +
          `Certaines pièces ont échoué : ${uploadErrors.join(' | ')}`;

        setFeedback({ type: 'error', message });
        Alert.alert('Préinscription créée avec réserves', message);
        return;
      }

      setFeedback({
        type: 'success',
        message:
          `Préinscription validée avec succès sous le numéro ${created.requestNumber}. ` +
          `Rendez-vous confirmé pour le ${selectedAppointmentDateLabel} à ${selectedAppointmentTime}. ` +
          `Documents envoyés : ${uploadedCount}.`,
      });
    } catch (error: any) {
      const message = normalizeError(error);
      setFeedback({ type: 'error', message });
      Alert.alert('Échec de la validation', message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintOrSaveTicket = async () => {
    if (!createdRegistration) return;

    try {
      setPrintingTicket(true);
      await printOrSaveTicket(createdRegistration);
    } catch (error: any) {
      Alert.alert('Impression impossible', normalizeError(error));
    } finally {
      setPrintingTicket(false);
    }
  };

  const closeTicketAndFinish = () => {
    setTicketModalVisible(false);
    Alert.alert(
      'Préinscription terminée',
      'Le ticket a été préparé. Le formulaire va être réinitialisé.',
      [
        {
          text: 'OK',
          onPress: () => {
            resetForm();
            if (navigation?.goBack) {
              navigation.goBack();
            }
          },
        },
      ]
    );
  };

  const appointmentReferenceValue = createdRegistration
    ? appointmentReference(createdRegistration.requestNumber, createdRegistration.appointmentAt)
    : '';

  return (
    <View style={styles.screen}>
      <AppHeader
        title="Portail demandeur d’emploi"
        subtitle="Préinscription numérique alignée au backend PNPE"
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.pageShell}>
            <View style={styles.hero}>
              <View style={styles.heroGlowOne} />
              <View style={styles.heroGlowTwo} />

              <View style={styles.heroTopRow}>
                <View style={styles.heroBadge}>
                  <MaterialCommunityIcons name="briefcase-account-outline" size={14} color="#0F172A" />
                  <Text style={styles.heroBadgeText}>Préinscription guidée</Text>
                </View>
                <View style={styles.heroRightPill}>
                  <Ionicons name="shield-checkmark-outline" size={14} color="#0F172A" />
                  <Text style={styles.heroRightPillText}>Portail public</Text>
                </View>
              </View>

              <Text style={styles.heroTitle}>Créer votre préinscription</Text>
              <Text style={styles.heroSubtitle}>
                Remplissez vos informations, choisissez votre domaine principal, sélectionnez un créneau réel
                disponible et joignez vos pièces justificatives avec une structure claire et professionnelle.
              </Text>

              <View style={styles.heroMetrics}>
                <View style={styles.metricItem}>
                  <Text style={styles.metricValue}>01</Text>
                  <Text style={styles.metricLabel}>Identité</Text>
                </View>
                <View style={styles.metricDivider} />
                <View style={styles.metricItem}>
                  <Text style={styles.metricValue}>02</Text>
                  <Text style={styles.metricLabel}>Profil</Text>
                </View>
                <View style={styles.metricDivider} />
                <View style={styles.metricItem}>
                  <Text style={styles.metricValue}>03</Text>
                  <Text style={styles.metricLabel}>Documents</Text>
                </View>
                <View style={styles.metricDivider} />
                <View style={styles.metricItem}>
                  <Text style={styles.metricValue}>04</Text>
                  <Text style={styles.metricLabel}>Rendez-vous</Text>
                </View>
              </View>
            </View>

            {feedback ? (
              <View
                style={[
                  styles.feedback,
                  feedback.type === 'success' ? styles.feedbackSuccess : styles.feedbackError,
                ]}
              >
                <Ionicons
                  name={feedback.type === 'success' ? 'checkmark-circle' : 'alert-circle'}
                  size={18}
                  color={feedback.type === 'success' ? '#166534' : '#991B1B'}
                />
                <Text
                  style={[
                    styles.feedbackText,
                    feedback.type === 'success'
                      ? styles.feedbackTextSuccess
                      : styles.feedbackTextError,
                  ]}
                >
                  {feedback.message}
                </Text>
              </View>
            ) : null}

            <Section
              icon={<Ionicons name="person-outline" size={18} color="#1D4ED8" />}
              title="Identité"
              subtitle="Informations de base du demandeur d’emploi"
            >
              <View style={styles.gridTwo}>
                <View style={styles.fieldBlock}>
                  <FieldLabel icon="person-outline" text="Prénom" required />
                  <TextInput
                    style={styles.input}
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder="Ex : Alex"
                    placeholderTextColor="#64748B"
                  />
                </View>

                <View style={styles.fieldBlock}>
                  <FieldLabel icon="card-outline" text="Nom" required />
                  <TextInput
                    style={styles.input}
                    value={lastName}
                    onChangeText={setLastName}
                    placeholder="Ex : Nguema"
                    placeholderTextColor="#64748B"
                  />
                </View>
              </View>

              <View style={styles.gridTwo}>
                <View style={styles.fieldBlock}>
                  <FieldLabel icon="call-outline" text="Téléphone" />
                  <TextInput
                    style={styles.input}
                    value={phone}
                    onChangeText={setPhone}
                    placeholder="+241 ..."
                    placeholderTextColor="#64748B"
                    keyboardType="phone-pad"
                  />
                </View>

                <View style={styles.fieldBlock}>
                  <FieldLabel icon="mail-outline" text="Email" />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="email@exemple.com"
                    placeholderTextColor="#64748B"
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
              </View>

              <View style={styles.fieldBlock}>
                <FieldLabel icon="location-outline" text="Ville" />
                <TextInput
                  style={styles.input}
                  value={city}
                  onChangeText={setCity}
                  placeholder="Libreville"
                  placeholderTextColor="#64748B"
                />
              </View>
            </Section>

            <Section
              icon={<Ionicons name="briefcase-outline" size={18} color="#7C3AED" />}
              title="Profil professionnel"
              subtitle="Sélection assistée du domaine principal et projet professionnel suggéré"
            >
              <View style={styles.gridTwo}>
                <View style={styles.fieldBlock}>
                  <FieldLabel icon="school-outline" text="Niveau d’étude" />
                  <View style={styles.selectBox}>
                    <Picker
                      selectedValue={educationLevel}
                      onValueChange={(value) => setEducationLevel(value)}
                      style={styles.picker}
                    >
                      <Picker.Item label="Sélectionner un niveau" value="" />
                      {EDUCATION_LEVELS.map((item) => (
                        <Picker.Item key={item} label={item} value={item} />
                      ))}
                    </Picker>
                  </View>
                </View>

                <View style={styles.fieldBlock}>
                  <FieldLabel icon="construct-outline" text="Compétence principale" required />
                  <View style={styles.selectBoxStrong}>
                    <Picker
                      selectedValue={primarySkill}
                      onValueChange={(value) => setPrimarySkill(value)}
                      style={styles.picker}
                    >
                      <Picker.Item label="Choisir un métier / domaine" value="" />
                      {SKILL_SUGGESTIONS.map((item) => (
                        <Picker.Item
                          key={item.value}
                          label={`${item.label} — ${item.family}`}
                          value={item.value}
                        />
                      ))}
                    </Picker>
                  </View>
                </View>
              </View>

              {selectedSkillMeta ? (
                <View style={styles.suggestionCard}>
                  <View style={styles.suggestionHeader}>
                    <View style={styles.suggestionBadge}>
                      <FontAwesome5 name="lightbulb" size={12} color="#B45309" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.suggestionTitle}>Suggestion de projet professionnel</Text>
                      <Text style={styles.suggestionSubtitle}>
                        {selectedSkillMeta.label} • {selectedSkillMeta.family}
                      </Text>
                    </View>
                    <Pressable style={styles.smallGhostButton} onPress={injectSuggestedSummary}>
                      <Ionicons name="refresh-outline" size={14} color="#1D4ED8" />
                      <Text style={styles.smallGhostButtonText}>Réappliquer</Text>
                    </Pressable>
                  </View>

                  <Text style={styles.suggestionText}>{selectedSkillMeta.summary}</Text>
                </View>
              ) : null}

              <View style={styles.fieldBlock}>
                <FieldLabel icon="document-text-outline" text="Résumé du projet professionnel" />
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={projectSummary}
                  onChangeText={(value) => {
                    setProjectSummary(value);
                    setSummaryTouched(true);
                  }}
                  placeholder="Le résumé se génère automatiquement selon le métier choisi, puis peut être ajusté."
                  placeholderTextColor="#64748B"
                  multiline
                />
              </View>

              <View style={styles.preferenceCard}>
                <View style={styles.preferenceLeft}>
                  <Ionicons name="navigate-outline" size={16} color="#0F172A" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.preferenceTitle}>Je suis autonome sur le portail</Text>
                    <Text style={styles.preferenceText}>
                      Je peux gérer seul mes démarches en ligne.
                    </Text>
                  </View>
                </View>
                <Switch value={autonomousOnPortal} onValueChange={setAutonomousOnPortal} />
              </View>

              <View style={styles.preferenceCard}>
                <View style={styles.preferenceLeft}>
                  <Ionicons name="folder-open-outline" size={16} color="#0F172A" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.preferenceTitle}>J’ai déjà toutes mes pièces</Text>
                    <Text style={styles.preferenceText}>
                      Mes documents sont prêts à être joints.
                    </Text>
                  </View>
                </View>
                <Switch value={hasRequiredDocuments} onValueChange={setHasRequiredDocuments} />
              </View>
            </Section>

            <Section
              icon={<Ionicons name="documents-outline" size={18} color="#059669" />}
              title="Documents"
              subtitle="Pièces justificatives, métadonnées et numérotation automatique"
            >
              <View style={styles.documentToolbar}>
                <Pressable style={styles.compactPrimaryButton} onPress={pickDocument} disabled={isPicking}>
                  {isPicking ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <MaterialCommunityIcons name="file-plus-outline" size={15} color="#FFFFFF" />
                      <Text style={styles.compactPrimaryButtonText}>Ajouter un document</Text>
                    </>
                  )}
                </Pressable>

                <View style={styles.helperPill}>
                  <Ionicons name="sparkles-outline" size={13} color="#334155" />
                  <Text style={styles.helperPillText}>Numéro auto</Text>
                </View>
              </View>

              {selectedDocuments.length === 0 ? (
                <View style={styles.emptyState}>
                  <MaterialCommunityIcons name="file-document-outline" size={28} color="#64748B" />
                  <Text style={styles.emptyStateTitle}>Aucun document sélectionné</Text>
                  <Text style={styles.emptyStateText}>
                    Ajoutez votre CNI, passeport, NIF, CV, diplôme, justificatif ou toute autre pièce.
                  </Text>
                </View>
              ) : (
                selectedDocuments.map((doc) => (
                  <View key={doc.id} style={styles.documentCard}>
                    <View style={styles.documentCardHeader}>
                      <View style={styles.documentCardTitleWrap}>
                        <View style={styles.documentIconWrap}>
                          <Ionicons name="document-attach-outline" size={17} color="#1D4ED8" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.documentCardTitle} numberOfLines={1}>
                            {doc.name}
                          </Text>
                          <Text style={styles.documentCardMeta}>Configuration du document</Text>
                        </View>
                      </View>

                      <Pressable style={styles.removeIconButton} onPress={() => removeDocument(doc.id)}>
                        <Ionicons name="trash-outline" size={15} color="#DC2626" />
                      </Pressable>
                    </View>

                    <View style={styles.fieldBlock}>
                      <FieldLabel icon="pricetag-outline" text="Titre du document" />
                      <TextInput
                        style={styles.input}
                        value={doc.label}
                        onChangeText={(value) => updateDocument(doc.id, 'label', value)}
                        placeholder="Ex : CV actualisé"
                        placeholderTextColor="#64748B"
                      />
                    </View>

                    <View style={styles.gridTwo}>
                      <View style={styles.fieldBlock}>
                        <FieldLabel icon="hash-outline" text="Numéro du document" />
                        <TextInput
                          style={[styles.input, styles.readOnlyInput]}
                          value={doc.documentNumber}
                          editable={false}
                          placeholder="Généré automatiquement"
                          placeholderTextColor="#64748B"
                        />
                      </View>

                      <View style={styles.fieldBlock}>
                        <FieldLabel icon="layers-outline" text="Type de document" />
                        <View style={styles.selectBox}>
                          <Picker
                            selectedValue={doc.documentType}
                            onValueChange={(value) => updateDocument(doc.id, 'documentType', value)}
                            style={styles.picker}
                          >
                            {DOCUMENT_TYPES.map((item) => (
                              <Picker.Item key={item.value} label={item.label} value={item.value} />
                            ))}
                          </Picker>
                        </View>
                      </View>
                    </View>

                    <View style={styles.fieldBlock}>
                      <FieldLabel icon="copy-outline" text="Face du document" />
                      <View style={styles.selectBox}>
                        <Picker
                          selectedValue={doc.side}
                          onValueChange={(value) => updateDocument(doc.id, 'side', value)}
                          style={styles.picker}
                        >
                          {DOCUMENT_SIDES.map((item) => (
                            <Picker.Item key={item.value} label={item.label} value={item.value} />
                          ))}
                        </Picker>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </Section>

            <Section
              icon={<Ionicons name="calendar-outline" size={18} color="#B45309" />}
              title="Rendez-vous"
              subtitle="Choix réel du créneau disponible renvoyé par le backend PNPE"
            >
              <View style={styles.gridTwo}>
                <View style={styles.fieldBlock}>
                  <FieldLabel icon="calendar-outline" text="Date disponible" required />
                  <View style={styles.selectBox}>
                    <Picker
                      selectedValue={selectedAppointmentDate}
                      onValueChange={(value) => setSelectedAppointmentDate(String(value))}
                      style={styles.picker}
                    >
                      {appointmentDays.map((day) => (
                        <Picker.Item key={day.id} label={day.label} value={day.isoDate} />
                      ))}
                    </Picker>
                  </View>
                </View>

                <View style={styles.fieldBlock}>
                  <FieldLabel icon="time-outline" text="Heure disponible" required />
                  <View style={[styles.selectBox, loadingSlots && styles.selectBoxLoading]}>
                    {loadingSlots ? (
                      <View style={styles.loadingSlotsInline}>
                        <ActivityIndicator size="small" color="#1D4ED8" />
                        <Text style={styles.loadingSlotsInlineText}>Chargement des créneaux...</Text>
                      </View>
                    ) : availableSlots.length === 0 ? (
                      <View style={styles.noSlotBox}>
                        <Ionicons name="alert-circle-outline" size={15} color="#92400E" />
                        <Text style={styles.noSlotText}>Aucun créneau disponible pour ce jour.</Text>
                      </View>
                    ) : (
                      <Picker
                        selectedValue={selectedAppointmentTime}
                        onValueChange={(value) => setSelectedAppointmentTime(String(value))}
                        style={styles.picker}
                      >
                        {availableSlots.map((slot) => (
                          <Picker.Item key={slot.id} label={slot.label} value={slot.value} />
                        ))}
                      </Picker>
                    )}
                  </View>
                </View>
              </View>

              <View style={styles.previewAppointmentCard}>
                <View style={styles.previewAppointmentIcon}>
                  <Ionicons name="ticket-outline" size={18} color="#92400E" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.previewAppointmentTitle}>Créneau retenu</Text>
                  <Text style={styles.previewAppointmentText}>
                    {selectedAppointmentIsoDateTime
                      ? `Votre rendez-vous sera enregistré pour le ${selectedAppointmentDateLabel} à ${selectedAppointmentTime}.`
                      : 'Sélectionnez d’abord une date disposant de créneaux disponibles.'}
                  </Text>
                </View>
              </View>
            </Section>

            <View style={styles.footerActions}>
              <Pressable
                style={[styles.compactSuccessButton, (!isFormValid || isSubmitting) && styles.disabledButton]}
                onPress={handleSubmit}
                disabled={!isFormValid || isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.compactSuccessButtonText}>Validation...</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.compactSuccessButtonText}>Valider ma préinscription</Text>
                  </>
                )}
              </Pressable>

              <Pressable style={styles.compactNeutralButton} onPress={resetForm}>
                <Ionicons name="refresh-outline" size={15} color="#0F172A" />
                <Text style={styles.compactNeutralButtonText}>Réinitialiser le formulaire</Text>
              </Pressable>
            </View>

            <Text style={styles.legalText}>
              En cas d’erreur, la plateforme affichera la cause exacte. En cas de succès, la date de rendez-vous
              choisie sera enregistrée et le ticket pourra être imprimé ou partagé au format PDF.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={ticketModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTicketModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.ticketShell}>
            <View style={styles.ticketTopBand}>
              <View style={styles.ticketTopBadge}>
                <Ionicons name="ticket-outline" size={14} color="#0F172A" />
                <Text style={styles.ticketTopBadgeText}>Ticket de rendez-vous</Text>
              </View>
              <Text style={styles.ticketTopTitle}>Convocation PNPE</Text>
              <Text style={styles.ticketTopSubtitle}>
                Présentation du dossier et prise en charge initiale
              </Text>
            </View>

            <View style={styles.ticketBody}>
              <View style={styles.ticketIdentityBlock}>
                <View style={styles.ticketIdentityAvatar}>
                  <Text style={styles.ticketIdentityAvatarText}>
                    {`${createdRegistration?.firstName?.[0] || ''}${createdRegistration?.lastName?.[0] || ''}`.toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ticketFullName}>
                    {createdRegistration?.firstName} {createdRegistration?.lastName}
                  </Text>
                  <Text style={styles.ticketMetaText}>
                    Numéro de demande : {createdRegistration?.requestNumber || '—'}
                  </Text>
                  <Text style={styles.ticketMetaText}>
                    Référence : {appointmentReferenceValue || '—'}
                  </Text>
                </View>
              </View>

              <View style={styles.ticketGrid}>
                <View style={styles.ticketInfoCard}>
                  <Text style={styles.ticketInfoLabel}>Date</Text>
                  <Text style={styles.ticketInfoValue}>
                    {formatTicketDateTime(createdRegistration?.appointmentAt).dateLabel}
                  </Text>
                </View>
                <View style={styles.ticketInfoCard}>
                  <Text style={styles.ticketInfoLabel}>Heure</Text>
                  <Text style={styles.ticketInfoValue}>
                    {formatTicketDateTime(createdRegistration?.appointmentAt).timeLabel}
                  </Text>
                </View>
                <View style={styles.ticketInfoCard}>
                  <Text style={styles.ticketInfoLabel}>Lieu</Text>
                  <Text style={styles.ticketInfoValue}>PNPE • Accueil</Text>
                </View>
                <View style={styles.ticketInfoCard}>
                  <Text style={styles.ticketInfoLabel}>Statut</Text>
                  <Text style={styles.ticketInfoValue}>Rendez-vous enregistré</Text>
                </View>
              </View>

              <View style={styles.ticketHighlight}>
                <Ionicons name="information-circle-outline" size={16} color="#92400E" />
                <Text style={styles.ticketHighlightText}>
                  Veuillez vous présenter 15 minutes avant l’heure prévue avec vos pièces utiles.
                </Text>
              </View>

              <View style={styles.ticketFooterNote}>
                <Text style={styles.ticketFooterNoteTitle}>Action disponible</Text>
                <Text style={styles.ticketFooterNoteText}>
                  Vous pouvez maintenant imprimer ce ticket ou l’enregistrer au format PDF.
                </Text>
              </View>

              <View style={styles.ticketActions}>
                <Pressable
                  style={styles.ticketPrintButton}
                  onPress={handlePrintOrSaveTicket}
                  disabled={printingTicket}
                >
                  {printingTicket ? (
                    <>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                      <Text style={styles.ticketPrintButtonText}>Préparation...</Text>
                    </>
                  ) : (
                    <>
                      <Ionicons name="print-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.ticketPrintButtonText}>Imprimer / enregistrer le ticket</Text>
                    </>
                  )}
                </Pressable>

                <Pressable style={styles.ticketDoneButton} onPress={closeTicketAndFinish}>
                  <Ionicons name="checkmark-circle-outline" size={16} color="#0F172A" />
                  <Text style={styles.ticketDoneButtonText}>Terminer</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F3F6FA',
  },

  scrollContent: {
    paddingVertical: 14,
    paddingBottom: 36,
  },

  pageShell: {
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
    paddingHorizontal: 16,
    gap: 14,
  },

  hero: {
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1E293B',
    overflow: 'hidden',
  },

  heroGlowOne: {
    position: 'absolute',
    top: -30,
    right: -10,
    width: 130,
    height: 130,
    borderRadius: 999,
    backgroundColor: 'rgba(59,130,246,0.12)',
  },

  heroGlowTwo: {
    position: 'absolute',
    bottom: -40,
    left: -20,
    width: 150,
    height: 150,
    borderRadius: 999,
    backgroundColor: 'rgba(168,85,247,0.10)',
  },

  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    gap: 10,
    flexWrap: 'wrap',
  },

  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FDE68A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },

  heroBadgeText: {
    color: '#0F172A',
    fontSize: 11,
    fontWeight: '900',
  },

  heroRightPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },

  heroRightPillText: {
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

  heroMetrics: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },

  metricItem: {
    flex: 1,
    alignItems: 'center',
  },

  metricValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },

  metricLabel: {
    color: '#CBD5E1',
    fontSize: 11,
    marginTop: 2,
    fontWeight: '700',
    textAlign: 'center',
  },

  metricDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },

  feedback: {
    flexDirection: 'row',
    gap: 8,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    alignItems: 'flex-start',
  },

  feedbackSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },

  feedbackError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },

  feedbackText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '700',
  },

  feedbackTextSuccess: {
    color: '#166534',
  },

  feedbackTextError: {
    color: '#991B1B',
  },

  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D9E2EC',
    overflow: 'hidden',
  },

  sectionHeader: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },

  sectionIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },

  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '600',
  },

  sectionBody: {
    padding: 16,
    gap: 14,
  },

  gridTwo: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },

  fieldBlock: {
    flex: 1,
    minWidth: 260,
  },

  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 7,
  },

  fieldLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: '#334155',
  },

  input: {
    minHeight: 46,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    color: '#0F172A',
    fontSize: 14,
  },

  textArea: {
    minHeight: 120,
    textAlignVertical: 'top',
    paddingTop: 12,
  },

  readOnlyInput: {
    backgroundColor: '#F8FAFC',
    color: '#1E3A8A',
    fontWeight: '800',
  },

  selectBox: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },

  selectBoxStrong: {
    minHeight: 46,
    borderWidth: 1.5,
    borderColor: '#93C5FD',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
  },

  selectBoxLoading: {
    minHeight: 58,
  },

  picker: {
    color: '#0F172A',
  },

  loadingSlotsInline: {
    minHeight: 56,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },

  loadingSlotsInlineText: {
    color: '#1D4ED8',
    fontSize: 12,
    fontWeight: '800',
  },

  noSlotBox: {
    minHeight: 56,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },

  noSlotText: {
    color: '#92400E',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },

  suggestionCard: {
    borderRadius: 14,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    padding: 12,
  },

  suggestionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },

  suggestionBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFEDD5',
    alignItems: 'center',
    justifyContent: 'center',
  },

  suggestionTitle: {
    color: '#9A3412',
    fontSize: 13,
    fontWeight: '900',
  },

  suggestionSubtitle: {
    color: '#C2410C',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },

  suggestionText: {
    color: '#7C2D12',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },

  smallGhostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },

  smallGhostButtonText: {
    color: '#1D4ED8',
    fontSize: 11,
    fontWeight: '900',
  },

  preferenceCard: {
    minHeight: 58,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FAFCFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },

  preferenceLeft: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },

  preferenceTitle: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 3,
  },

  preferenceText: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },

  documentToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },

  compactPrimaryButton: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#1D4ED8',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    alignSelf: 'flex-start',
  },

  compactPrimaryButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },

  helperPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },

  helperPillText: {
    color: '#334155',
    fontSize: 11,
    fontWeight: '800',
  },

  emptyState: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FAFCFF',
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
  },

  emptyStateTitle: {
    marginTop: 8,
    color: '#334155',
    fontSize: 13,
    fontWeight: '900',
  },

  emptyStateText: {
    marginTop: 5,
    color: '#64748B',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    fontWeight: '600',
  },

  documentCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FCFDFE',
    padding: 14,
    gap: 12,
  },

  documentCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },

  documentCardTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  documentIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  documentCardTitle: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '900',
  },

  documentCardMeta: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },

  removeIconButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },

  previewAppointmentCard: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
  },

  previewAppointmentIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFEDD5',
  },

  previewAppointmentTitle: {
    color: '#9A3412',
    fontWeight: '900',
    fontSize: 13,
    marginBottom: 4,
  },

  previewAppointmentText: {
    color: '#7C2D12',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },

  footerActions: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
    alignItems: 'center',
  },

  compactSuccessButton: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: '#16A34A',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    alignSelf: 'flex-start',
  },

  compactSuccessButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },

  compactNeutralButton: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    alignSelf: 'flex-start',
  },

  compactNeutralButtonText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '900',
  },

  disabledButton: {
    opacity: 0.55,
  },

  legalText: {
    color: '#64748B',
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'center',
    fontWeight: '600',
    paddingHorizontal: 6,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.58)',
    justifyContent: 'center',
    padding: 18,
  },

  ticketShell: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#D9E2EC',
  },

  ticketTopBand: {
    backgroundColor: '#0F172A',
    padding: 18,
  },

  ticketTopBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    backgroundColor: '#FDE68A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 12,
  },

  ticketTopBadgeText: {
    color: '#0F172A',
    fontWeight: '900',
    fontSize: 11,
  },

  ticketTopTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 4,
  },

  ticketTopSubtitle: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '600',
  },

  ticketBody: {
    padding: 18,
    gap: 16,
  },

  ticketIdentityBlock: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },

  ticketIdentityAvatar: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: '#E9F1FF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  ticketIdentityAvatarText: {
    color: '#1D4ED8',
    fontWeight: '900',
    fontSize: 17,
  },

  ticketFullName: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 4,
  },

  ticketMetaText: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '700',
  },

  ticketGrid: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },

  ticketInfoCard: {
    minWidth: '47%',
    flexGrow: 1,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCE8FA',
    backgroundColor: '#F8FAFF',
    padding: 14,
  },

  ticketInfoLabel: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 7,
    textTransform: 'uppercase',
  },

  ticketInfoValue: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 20,
  },

  ticketHighlight: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 16,
    padding: 14,
  },

  ticketHighlightText: {
    flex: 1,
    color: '#92400E',
    lineHeight: 19,
    fontWeight: '700',
    fontSize: 12,
  },

  ticketFooterNote: {
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },

  ticketFooterNoteTitle: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 6,
  },

  ticketFooterNoteText: {
    color: '#475569',
    fontSize: 12,
    lineHeight: 19,
    fontWeight: '600',
  },

  ticketActions: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },

  ticketPrintButton: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: '#1D4ED8',
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
  },

  ticketPrintButtonText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 12,
  },

  ticketDoneButton: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  ticketDoneButtonText: {
    color: '#0F172A',
    fontWeight: '900',
    fontSize: 12,
  },
});