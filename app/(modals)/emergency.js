import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  ScrollView,
  Linking,
  Alert
} from 'react-native';
import { Phone, MapPin, AlertTriangle, Clock } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase.ts';
import { useAuth } from '../context/AuthContext.js';

// --- Constants and Theme (Simplified Red/Dark Theme) ---
const COLORS = {
  background: '#C42621', // A deep red from the image
  backgroundLight: '#DD3333',
  text: '#FFFFFF',
  textSecondary: 'rgba(255, 255, 255, 0.7)',
  card: 'rgba(0, 0, 0, 0.3)', // A semi-transparent black for the cards
  cardLight: 'rgba(0, 0, 0, 0.5)',
  buttonBackground: '#FFFFFF',
  buttonText: '#000000',
};

// --- Main Emergency Screen Component ---
const EmergencyScreen = () => {
  const router = useRouter();
  const { user } = useAuth();
  const [countdown, setCountdown] = useState(10);
  const [isCountingDown, setIsCountingDown] = useState(false);
  const [emergencyTriggered, setEmergencyTriggered] = useState(false);
  const [emergencyContacts, setEmergencyContacts] = useState([]);
  const [medicalInfo, setMedicalInfo] = useState(null);
  const [currentLocation, setCurrentLocation] = useState({
    latitude: null,
    longitude: null,
    address: 'Fetching location...'
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchAllData = async () => {
      await Promise.all([
        fetchEmergencyContacts(),
        fetchMedicalInfo(),
        fetchCurrentLocation()
      ]);
      setIsLoading(false);
      setIsCountingDown(true);
    };

    fetchAllData();
  }, []);

  useEffect(() => {
    if (!isCountingDown) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setIsCountingDown(false);
          if (!emergencyTriggered) {
            const primaryContact = emergencyContacts.find(contact => contact.priority === 1);
            if (primaryContact) {
              Linking.openURL(`tel:${primaryContact.number}`);
              // Send SMS to all contacts
              emergencyContacts.forEach(contact => {
                Linking.openURL(`sms:${contact.number}?body=Emergency: I have been in an accident. Location: ${currentLocation.address}`);
              });
              console.log(`Emergency call and messages initiated`);
            }
            setEmergencyTriggered(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isCountingDown, emergencyTriggered, emergencyContacts, currentLocation]);

  const fetchEmergencyContacts = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('emergency_contacts')
        .select('*')
        .eq('user_id', user.id)
        .order('priority');

      if (error) throw error;
      setEmergencyContacts(data || []);
    } catch (error) {
      console.error('Error fetching emergency contacts:', error);
      Alert.alert('Error', 'Failed to load emergency contacts');
    }
  };

  const fetchMedicalInfo = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('medical_info')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (error && error.code !== 'PGRST116') throw error; // PGRST116 is "not found"
      setMedicalInfo(data);
    } catch (error) {
      console.error('Error fetching medical info:', error);
      Alert.alert('Error', 'Failed to load medical information');
    }
  };

  const fetchCurrentLocation = async () => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Location permission is required for emergency services');
        setCurrentLocation(prev => ({ ...prev, address: 'Location permission denied' }));
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;

      // Reverse geocode to get address
      const geocode = await Location.reverseGeocodeAsync({ latitude, longitude });
      const address = geocode[0] ? `${geocode[0].street || ''} ${geocode[0].city || ''}, ${geocode[0].region || ''}`.trim() : 'Address not found';

      setCurrentLocation({
        latitude,
        longitude,
        address
      });
    } catch (error) {
      console.error('Error fetching location:', error);
      setCurrentLocation(prev => ({ ...prev, address: 'Unable to fetch location' }));
    }
  };

  const handleImOk = () => {
    setIsCountingDown(false);
    router.back();
  };

  const handleCallEmergency = (contact) => {
    Linking.openURL(`tel:${contact.number}`);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <ScrollView contentContainerStyle={styles.container}>


        {/* Emergency Header */}
        <View style={styles.header}>
          <AlertTriangle size={80} color={COLORS.text} style={styles.alertIcon} />
          <Text style={styles.headerTitle}>
            Emergency Detected
          </Text>
          <Text style={styles.headerSubtitle}>
            Crash or sudden stop detected
          </Text>
        </View>

        {/* Countdown or Status */}
        {isCountingDown ? (
          <View style={styles.countdownContainer}>
            <Text style={styles.countdownText}>
              {countdown}
            </Text>
            <Text style={styles.countdownSubtitle}>
              Emergency services will be contacted
            </Text>
          </View>
        ) : (
          <View style={styles.countdownContainer}>
            <Clock size={60} color={COLORS.text} style={styles.clockIcon} />
            <Text style={styles.statusText}>
              Emergency protocols ready
            </Text>
          </View>
        )}

        {/* I'm OK Button */}
        <TouchableOpacity
          onPress={handleImOk}
          style={styles.imOkButton}
        >
          <Text style={styles.imOkButtonText}>
            I'M OKAY
          </Text>
        </TouchableOpacity>

        {/* Location Info */}
        <View style={styles.locationCard}>
          <View style={styles.locationContent}>
            <MapPin size={24} color={COLORS.text} style={{ marginTop: 4 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.locationTitle}>Current Location</Text>
              <Text style={styles.locationAddress}>{currentLocation.address}</Text>
              <Text style={styles.locationCoords}>
                {currentLocation.latitude ? `${currentLocation.latitude.toFixed(6)}, ${currentLocation.longitude.toFixed(6)}` : ''}
              </Text>
            </View>
          </View>
        </View>

        {/* Medical Info */}
        <View style={styles.medicalCard}>
          <Text style={styles.medicalTitle}>Medical Information</Text>
          <Text style={styles.medicalText}>
            Blood Type: {medicalInfo?.blood_type || 'Not specified'}
          </Text>
          <Text style={styles.medicalText}>
            Allergies: {medicalInfo?.allergies || 'None specified'}
          </Text>
          <Text style={styles.medicalText}>
            Conditions: {medicalInfo?.conditions || 'None specified'}
          </Text>
          <Text style={styles.medicalText}>
            Medications: {medicalInfo?.medications || 'None specified'}
          </Text>
        </View>

        {/* Emergency Contacts */}
        <View style={styles.contactsContainer}>
          <Text style={styles.contactsTitle}>Emergency Contacts</Text>
          <View style={styles.contactList}>
            {emergencyContacts.map((contact) => (
              <TouchableOpacity
                key={contact.name}
                onPress={() => handleCallEmergency(contact)}
                style={styles.contactItem}
              >
                <View style={styles.contactIconContainer}>
                  <Phone size={24} color={COLORS.text} />
                </View>
                <View style={styles.contactTextContainer}>
                  <Text style={styles.contactName}>{contact.name}</Text>
                  <Text style={styles.contactNumber}>{contact.number}</Text>
                </View>
                <Text style={styles.contactPriority}>
                  #{contact.priority}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

// --- Stylesheet ---
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 48,
    paddingBottom: 32,
    alignItems: 'center',
  },
  closeButtonContainer: {
    position: 'absolute',
    top: 48,
    right: 24,
    zIndex: 10,
  },
  closeButton: {
    width: 48,
    height: 48,
    backgroundColor: COLORS.card,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Header styles
  header: {
    alignItems: 'center',
    marginBottom: 48,
  },
  alertIcon: {
    marginBottom: 16,
    // Note: React Native does not have a native way to animate a pulse effect
    // as easily as with CSS. This is a visual representation.
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 18,
    color: COLORS.textSecondary,
  },
  // Countdown/Status styles
  countdownContainer: {
    alignItems: 'center',
    marginBottom: 48,
  },
  countdownText: {
    fontSize: 96,
    fontWeight: 'bold',
    color: COLORS.text,
    // Pulse animation is not directly supported in React Native StyleSheet
  },
  countdownSubtitle: {
    fontSize: 20,
    color: COLORS.textSecondary,
  },
  clockIcon: {
    marginBottom: 16,
  },
  statusText: {
    fontSize: 20,
    color: COLORS.text,
  },
  // I'm OK button styles
  imOkButton: {
    width: '100%',
    maxWidth: 384,
    backgroundColor: COLORS.buttonBackground,
    paddingVertical: 24,
    borderRadius: 16,
    marginBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 8,
  },
  imOkButtonText: {
    color: COLORS.buttonText,
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  // Location card styles
  locationCard: {
    width: '100%',
    maxWidth: 384,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  locationContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    columnGap: 12,
  },
  locationTitle: {
    color: COLORS.text,
    fontWeight: '600',
    marginBottom: 4,
  },
  locationAddress: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  locationCoords: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 12,
    marginTop: 4,
  },
  // Medical card styles
  medicalCard: {
    width: '100%',
    maxWidth: 384,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  medicalTitle: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 20,
    marginBottom: 12,
  },
  medicalText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginBottom: 8,
  },
  // Contacts styles
  contactsContainer: {
    width: '100%',
    paddingBottom: 24,
  },
  contactsTitle: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 20,
    marginBottom: 16,
  },
  contactList: {
    rowGap: 12,
  },
  contactItem: {
    width: '100%',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 16,
  },
  contactIconContainer: {
    width: 48,
    height: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contactTextContainer: {
    flex: 1,
  },
  contactName: {
    color: COLORS.text,
    fontWeight: '600',
  },
  contactNumber: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  contactPriority: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 14,
  },
});

export default EmergencyScreen;