import { RoleName } from '@/types';

export function roleTitle(role?: RoleName | string) {
  switch (role) {
    case 'ROLE_DG': return 'Direction générale';
    case 'ROLE_RESPONSABLE_AGENCE': return 'Responsable d’antenne';
    case 'ROLE_GESTIONNAIRE': return 'Gestionnaire';
    case 'ROLE_CONSEILLER': return 'Conseiller référent';
    case 'ROLE_ACCUEIL': return 'Accueil';
    case 'ROLE_POLE_SCAN': return 'Pôle scan';
    case 'ROLE_ADMIN_CENTRAL': return 'Administration centrale';
    case 'ROLE_SUPER_ADMIN': return 'Super administrateur';
    case 'ROLE_OPERATEUR': return 'Opérateur';
    case 'ROLE_CONSULTATION': return 'Consultation';
    default: return 'Utilisateur interne';
  }
}
