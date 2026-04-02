import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { createStackNavigator } from '@react-navigation/stack';
import { useAuth } from '../context/AuthContext';
import PublicHomeScreen from '../screens/PublicHomeScreen';
import LoginScreen from '../screens/LoginScreen';
import PublicPreRegistrationScreen from '../screens/PublicPreRegistrationScreen';
import AppDrawer from './AppDrawer';

export type RootStackParamList = {
  PublicHome: undefined;
  Login: undefined;
  PublicPreRegistration: undefined;
  AppDrawer: undefined;
};

const Stack = createStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loaderWrap}>
        <ActivityIndicator size="large" color="#1D4ED8" />
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false }}
      key={isAuthenticated ? 'private-stack' : 'public-stack'}
    >
      {isAuthenticated ? (
        <Stack.Screen name="AppDrawer" component={AppDrawer} />
      ) : (
        <>
          <Stack.Screen name="PublicHome" component={PublicHomeScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="PublicPreRegistration" component={PublicPreRegistrationScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  loaderWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F6FA',
  },
});