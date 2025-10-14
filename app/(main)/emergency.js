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
  Alert,
  TextInput,
  Modal
} from 'react-native';
import { Phone, MapPin, AlertTriangle, X, Edit } from 'lucide-react-native';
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
  const [emergencyContacts, setEmergencyContacts] = useState([]);
  const [medicalInfo, setMedicalInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentLocation, setCurrentLocation] = useState({
    latitude: null,
    longitude: null,
    address: 'Fetching location...'
  });
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editForm, setEditForm] = useState({
    blood_type: '',
    allergies: '',
    conditions: '',
    medications: ''
  });

  useEffect(() => {
    fetchEmergencyContacts();
    fetchMedicalInfo();
    fetchCurrentLocation();
  }, []);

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
    } finally {
      setLoading(false);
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
    router.back();
  };

  const handleCallEmergency = (contact) => {
    Linking.openURL(`tel:${contact.phone}`);
  };

  const handleEditMedicalInfo = () => {
    setEditForm({
      blood_type: medicalInfo?.blood_type || '',
      allergies: medicalInfo?.allergies || '',
      conditions: medicalInfo?.conditions || '',
      medications: medicalInfo?.medications || ''
    });
    setIsEditModalVisible(true);
  };

  const handleSaveMedicalInfo = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('medical_info')
        .upsert({
          user_id: user.id,
          blood_type: editForm.blood_type,
          allergies: editForm.allergies,
          conditions: editForm.conditions,
          medications: editForm.medications
        });

      if (error) throw error;

      setMedicalInfo(data[0] || data);
      setIsEditModalVisible(false);
      Alert.alert('Success', 'Medical information updated successfully');
    } catch (error) {
      console.error('Error saving medical info:', error);
      Alert.alert('Error', 'Failed to save medical information');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <ScrollView contentContainerStyle={styles.container}>
        {/* Close Button */}
        <View style={styles.closeButtonContainer}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.closeButton}
          >
            <X size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        {/* Emergency Header */}
        <View style={styles.header}>
          <AlertTriangle size={80} color={COLORS.text} style={styles.alertIcon} />
          <Text style={styles.headerTitle}>
            Emergency Screen
          </Text>
          <Text style={styles.headerSubtitle}>
            Access emergency information and contacts
          </Text>
        </View>

        {/* Medical Info */}
        <View style={styles.medicalCard}>
          <View style={styles.medicalHeader}>
            <Text style={styles.medicalTitle}>Medical Information</Text>
            <TouchableOpacity onPress={handleEditMedicalInfo} style={styles.editButton}>
              <Edit size={20} color={COLORS.text} />
            </TouchableOpacity>
          </View>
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

        {/* Location Info */}
        <View style={styles.locationCard}>
          <View style={styles.locationContent}>
            <MapPin size={24} color={COLORS.text} style={{ marginTop: 4 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.locationTitle}>Current Location</Text>
              <Text style={styles.locationAddress}>{currentLocation.address}</Text>
              {currentLocation.latitude && currentLocation.longitude && (
                <Text style={styles.locationCoords}>
                  {currentLocation.latitude.toFixed(6)}, {currentLocation.longitude.toFixed(6)}
                </Text>
              )}
            </View>
          </View>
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

        {/* Edit Medical Info Modal */}
        <Modal
          visible={isEditModalVisible}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setIsEditModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Edit Medical Information</Text>

              <TextInput
                style={styles.input}
                placeholder="Blood Type"
                placeholderTextColor={COLORS.textSecondary}
                value={editForm.blood_type}
                onChangeText={(text) => setEditForm(prev => ({ ...prev, blood_type: text }))}
              />

              <TextInput
                style={styles.input}
                placeholder="Allergies"
                placeholderTextColor={COLORS.textSecondary}
                value={editForm.allergies}
                onChangeText={(text) => setEditForm(prev => ({ ...prev, allergies: text }))}
              />

              <TextInput
                style={styles.input}
                placeholder="Medical Conditions"
                placeholderTextColor={COLORS.textSecondary}
                value={editForm.conditions}
                onChangeText={(text) => setEditForm(prev => ({ ...prev, conditions: text }))}
              />

              <TextInput
                style={styles.input}
                placeholder="Medications"
                placeholderTextColor={COLORS.textSecondary}
                value={editForm.medications}
                onChangeText={(text) => setEditForm(prev => ({ ...prev, medications: text }))}
              />

              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => setIsEditModalVisible(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalButton, styles.saveButton]}
                  onPress={handleSaveMedicalInfo}
                >
                  <Text style={styles.saveButtonText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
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
  // Status styles
  statusContainer: {
    alignItems: 'center',
    marginBottom: 48,
  },
  statusText: {
    fontSize: 20,
    color: COLORS.text,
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
  medicalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  medicalTitle: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 20,
  },
  editButton: {
    padding: 4,
  },
  medicalText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginBottom: 8,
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
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '90%',
    maxWidth: 384,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 24,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 24,
    textAlign: 'center',
  },
  input: {
    backgroundColor: COLORS.cardLight,
    color: COLORS.text,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    fontSize: 16,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 24,
  },
  modalButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 8,
  },
  cancelButton: {
    backgroundColor: COLORS.cardLight,
  },
  saveButton: {
    backgroundColor: COLORS.buttonBackground,
  },
  cancelButtonText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '600',
  },
  saveButtonText: {
    color: COLORS.buttonText,
    fontSize: 16,
    fontWeight: '600',
  },
});

export default EmergencyScreen;