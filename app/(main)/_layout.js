import React from 'react';
import { Tabs } from 'expo-router';
import { View, Text, StyleSheet } from 'react-native';
import { 
  MapPin, 
  Route, 
  AlertTriangle, 
  Users, 
  Settings 
} from 'lucide-react-native';

// --- Constants (Matching the dark theme and icon colors) ---
const COLORS = {
  activeIcon: '#00BCD4', // Teal/Blue for active link
  activeBackground: 'rgba(0, 188, 212, 0.15)', // Active background for the tab
  inactive: '#A0A0A0', // Grey for inactive icons/text
  tabBarBackground: '#1F1F1F', // Dark background for the entire bar
  sosRed: '#FF3B30', // Bright Red for the SOS button
};

// --- Custom Tab Bar Icon Component ---
const CustomTabIcon = ({ icon: Icon, label, color, focused, isSos }) => (
  <View style={styles.tabItemContainer}>
    <View style={[
      styles.iconWrapper,
      focused && !isSos && { backgroundColor: COLORS.activeBackground },
      isSos && { backgroundColor: COLORS.sosRed, height: 64, width: 64, borderRadius: 32, transform: [{ translateY: -16 }] }, // SOS Button Style
    ]}>
      <Icon 
        color={isSos ? COLORS.text : color} 
        size={isSos ? 32 : 24} 
      />
    </View>
    {!isSos && (
      <Text style={[styles.tabLabel, { color: color }]}>
        {label}
      </Text>
    )}
  </View>
);

// --- Main Tabs Component ---
export default function MainTabs() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false, // We'll render the label inside the custom component
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: COLORS.activeIcon,
        tabBarInactiveTintColor: COLORS.inactive,
      }}
    >
      <Tabs.Screen 
        name="home" 
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <CustomTabIcon 
              icon={MapPin} 
              label="Home" 
              color={focused ? COLORS.activeIcon : COLORS.inactive}
              focused={focused}
            />
          ),
        }} 
      />
      <Tabs.Screen 
        name="routes" 
        options={{
          title: 'Routes',
          tabBarIcon: ({ color, focused }) => (
            <CustomTabIcon 
              icon={Route} 
              label="Routes" 
              color={focused ? COLORS.activeIcon : COLORS.inactive}
              focused={focused}
            />
          ),
        }} 
      />
      <Tabs.Screen
        name="emergency"
        options={{
          title: 'SOS',
          tabBarIcon: ({ color, focused }) => (
            <CustomTabIcon
              icon={AlertTriangle}
              label="SOS"
              color={COLORS.sosRed} // Always red in the icon, white inside the red circle
              focused={focused}
              isSos={true} // Special flag for the large, central button
            />
          ),
        }}
      />
      <Tabs.Screen
        name="(modals)"
        options={{
          href: null, // Hide from tab bar
        }}
      />

      <Tabs.Screen 
        name="profile" 
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <CustomTabIcon 
              icon={Settings} 
              label="Profile" 
              color={focused ? COLORS.activeIcon : COLORS.inactive}
              focused={focused}
            />
          ),
        }} 
      />


    </Tabs>
  );
}

// --- Stylesheet ---
const styles = StyleSheet.create({
  tabBar: {
    height: 80, // Increased height to accommodate the centered SOS button
    backgroundColor: COLORS.tabBarBackground,
    borderTopWidth: 0, // Remove the default border
    paddingHorizontal: 10,
    paddingBottom: 8,
  },
  tabItemContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10, // Adjust padding up slightly
  },
  iconWrapper: {
    padding: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    height: 48, 
    width: 48,
    // Note: The SOS button will override these dimensions with its specific style
  },
  tabLabel: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: '600',
  },
});