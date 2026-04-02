import React from 'react';
import { createDrawerNavigator, DrawerContentScrollView, DrawerItem } from '@react-navigation/drawer';
import { Text, View } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import RoleHomeScreen from '@/screens/RoleHomeScreen';
import JobSeekersScreen from '@/screens/JobSeekersScreen';
import PreRegistrationsScreen from '@/screens/PreRegistrationsScreen';
import CompaniesScreen from '@/screens/CompaniesScreen';
import InterviewsScreen from '@/screens/InterviewsScreen';
import TrainingsScreen from '@/screens/TrainingsScreen';
import PlacementsScreen from '@/screens/PlacementsScreen';
import ProfileScreen from '@/screens/ProfileScreen';
import { colors } from '@/constants/theme';

const Drawer = createDrawerNavigator();

const menuByRole: Record<string, string[]> = {
  ROLE_DG: ['Accueil', 'Demandeurs', 'Préinscriptions', 'Entreprises', 'Entretiens', 'Formations', 'Placements', 'Profil'],
  ROLE_RESPONSABLE_AGENCE: ['Accueil', 'Demandeurs', 'Préinscriptions', 'Entreprises', 'Entretiens', 'Formations', 'Placements', 'Profil'],
  ROLE_GESTIONNAIRE: ['Accueil', 'Demandeurs', 'Préinscriptions', 'Entreprises', 'Entretiens', 'Formations', 'Placements', 'Profil'],
  ROLE_CONSEILLER: ['Accueil', 'Demandeurs', 'Préinscriptions', 'Entreprises', 'Entretiens', 'Formations', 'Placements', 'Profil'],
  ROLE_ACCUEIL: ['Accueil', 'Préinscriptions', 'Demandeurs', 'Profil'],
  ROLE_POLE_SCAN: ['Accueil', 'Préinscriptions', 'Demandeurs', 'Profil'],
  ROLE_ADMIN_CENTRAL: ['Accueil', 'Demandeurs', 'Préinscriptions', 'Entreprises', 'Entretiens', 'Formations', 'Placements', 'Profil'],
  ROLE_SUPER_ADMIN: ['Accueil', 'Demandeurs', 'Préinscriptions', 'Entreprises', 'Entretiens', 'Formations', 'Placements', 'Profil'],
  ROLE_OPERATEUR: ['Accueil', 'Demandeurs', 'Préinscriptions', 'Profil'],
  ROLE_CONSULTATION: ['Accueil', 'Demandeurs', 'Entreprises', 'Entretiens', 'Formations', 'Placements', 'Profil'],
};

const screenMap: Record<string, React.ComponentType<any>> = {
  Accueil: RoleHomeScreen,
  Demandeurs: JobSeekersScreen,
  'Préinscriptions': PreRegistrationsScreen,
  Entreprises: CompaniesScreen,
  Entretiens: InterviewsScreen,
  Formations: TrainingsScreen,
  Placements: PlacementsScreen,
  Profil: ProfileScreen,
};

function CustomDrawerContent(props: any) {
  const { session, logout } = useAuth();
  return (
    <DrawerContentScrollView {...props} contentContainerStyle={{ flex: 1, backgroundColor: colors.navy }}>
      <View style={{ padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' }}>
        <Text style={{ color: '#7fb4ff', fontSize: 12, fontWeight: '700', letterSpacing: 1.5 }}>ESPACE INTERNE PNPE</Text>
        <Text style={{ color: '#fff', marginTop: 8, fontSize: 20, fontWeight: '800' }}>{session?.fullName}</Text>
        <Text style={{ color: '#CFDBFF', marginTop: 4 }}>{session?.role}</Text>
      </View>
      <View style={{ paddingTop: 12, flex: 1 }}>
        {props.state.routes.map((route: any, index: number) => (
          <DrawerItem
            key={route.key}
            label={route.name}
            labelStyle={{ color: '#fff', fontWeight: '700' }}
            focused={props.state.index === index}
            activeBackgroundColor="rgba(255,255,255,0.12)"
            onPress={() => props.navigation.navigate(route.name)}
          />
        ))}
      </View>
      <DrawerItem label="Déconnexion" labelStyle={{ color: '#fff', fontWeight: '700' }} onPress={logout} />
    </DrawerContentScrollView>
  );
}

export default function AppDrawer() {
  const { session } = useAuth();
  const role = session?.role || 'ROLE_CONSEILLER';
  const allowed = menuByRole[role] || menuByRole.ROLE_CONSEILLER;

  return (
    <Drawer.Navigator
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: { backgroundColor: colors.navy, width: 310 },
      }}
    >
      {allowed.map((screenName) => (
        <Drawer.Screen key={screenName} name={screenName} component={screenMap[screenName]} />
      ))}
    </Drawer.Navigator>
  );
}
