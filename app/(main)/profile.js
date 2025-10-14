import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Alert,
  TextInput,
  Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  User,
  Settings,
  Shield,
  MapPin,
  Award,
  Bike,
  ChevronRight,
  ChevronDown,
  Sun, // Using Sun instead of Moon as it's more common in dark mode settings
  Edit,
  X,
} from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

// --- Constants and Theme (Simplified Dark Theme) ---
const COLORS = {
  background: '#121212',
  card: '#1F1F1F',
  text: '#E0E0E0',
  textSecondary: '#A0A0A0',
  primary: '#007AFF', // Blue
  success: '#34C759', // Green
  warning: '#FFCC00', // Yellow/Gold
  danger: '#FF3B30', // Red
};

// --- Main Profile Screen Component ---
const ProfileScreen = () => {
  console.log('ProfileScreen: Component rendered');
  const { user, logout, getProfile, updateProfile } = useAuth();
  console.log('ProfileScreen: user from auth:', user);
  const [userStats, setUserStats] = useState({
    totalMiles: 0,
    routesCompleted: 0,
    safetyScore: 0,
    communityRank: 'Beginner'
  });

  const [expandedGroups, setExpandedGroups] = useState({
    0: true, // Safety & Emergency expanded by default
    1: false,
    2: false
  });

  const [bikeModalVisible, setBikeModalVisible] = useState(false);
  const [bikeForm, setBikeForm] = useState({
    bike_make: '',
    bike_model: '',
    bike_year: ''
  });

  const [emergencyModalVisible, setEmergencyModalVisible] = useState(false);
  const [emergencyContacts, setEmergencyContacts] = useState([]);
  const [newContact, setNewContact] = useState({
    name: '',
    phone: '',
    relationship: ''
  });

  const [achievements] = useState([
    { name: 'Safety First', description: '100 rides without incident', earned: true },
    { name: 'Explorer', description: 'Completed 25 scenic routes', earned: true },
    { name: 'Community Hero', description: 'Helped 10 riders', earned: false },
    { name: 'Mountain Master', description: 'Conquered 10 mountain passes', earned: true },
  ]);

  const settingsGroups = useMemo(() => [
    {
      title: 'Safety & Emergency',
      icon: Shield,
      items: [
        { label: 'Crash Detection', value: 'Enabled', critical: true },
        { label: 'Emergency Contacts', value: `${emergencyContacts.length} contacts` },
        { label: 'Location Sharing', value: 'Family only' },
        { label: 'Medical Information', value: 'Complete' }
      ]
    },
    {
      title: 'Navigation',
      icon: MapPin,
      items: [
        { label: 'Voice Navigation', value: 'On' },
        { label: 'Route Preferences', value: 'Scenic' },
        { label: 'Avoid Highways', value: 'Off' },
        { label: 'Speed Alerts', value: 'On' }
      ]
    },
    {
      title: 'App Settings',
      icon: Settings,
      items: [
        { label: 'Notifications', value: 'All' },
        { label: 'Dark Mode', value: 'Always' },
        { label: 'High Contrast', value: 'Auto' },
        { label: 'Glove Mode', value: 'On' }
      ]
    }
  ], [emergencyContacts.length]);

  useEffect(() => {
    console.log('ProfileScreen: useEffect triggered, user:', user);
    if (user) {
      // Update stats from user data
      setUserStats({
        totalMiles: user.profile?.total_distance || 0,
        routesCompleted: user.profile?.total_rides || 0,
        safetyScore: 98, // This could come from backend
        communityRank: user.profile?.rider_level || 'Beginner'
      });
      // Update emergency contacts from user data
      setEmergencyContacts(user.emergencyContacts || []);
      console.log('ProfileScreen: emergencyContacts set to:', user.emergencyContacts || []);
    } else {
      console.log('ProfileScreen: user is null, setting emergencyContacts to empty');
      setEmergencyContacts([]);
    }
  }, [user]);

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Logout', onPress: logout }
      ]
    );
  };

  const handleSettingPress = useCallback((item) => {
    if (item.label === 'Emergency Contacts') {
      setEmergencyModalVisible(true);
    } else {
      // This is a placeholder for handling other setting item presses
      console.log(`Setting item pressed: ${item.label}`);
    }
  }, []);

  const handleAddEmergencyContact = async () => {
    if (!newContact.name || !newContact.phone || !newContact.relationship) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    try {
      const { data, error } = await supabase
        .from('emergency_contacts')
        .insert({
          user_id: user.id,
          name: newContact.name,
          phone: newContact.phone,
          relationship: newContact.relationship,
          priority: emergencyContacts.length + 1
        })
        .select()
        .single();

      if (error) {
        Alert.alert('Error', error.message || 'Failed to add emergency contact');
        return;
      }

      // Refresh user data to update emergency contacts in AuthContext
      await getProfile();
      setNewContact({ name: '', phone: '', relationship: '' });
      setEmergencyModalVisible(false);
      Alert.alert('Success', 'Emergency contact added successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to add emergency contact');
    }
  };

  const handleRemoveEmergencyContact = async (contactId) => {
    Alert.alert(
      'Remove Contact',
      'Are you sure you want to remove this emergency contact?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('emergency_contacts')
                .delete()
                .eq('id', contactId);

              if (error) {
                Alert.alert('Error', error.message || 'Failed to remove emergency contact');
                return;
              }

              const updatedContacts = emergencyContacts.filter(contact => contact.id !== contactId);
              setEmergencyContacts(updatedContacts);
              Alert.alert('Success', 'Emergency contact removed successfully');
            } catch (error) {
              Alert.alert('Error', 'Failed to remove emergency contact');
            }
          }
        }
      ]
    );
  };

  const handleEditBike = () => {
    setBikeForm({
      bike_make: user?.profile?.bike_make || '',
      bike_model: user?.profile?.bike_model || '',
      bike_year: user?.profile?.bike_year?.toString() || ''
    });
    setBikeModalVisible(true);
  };

  const handleSaveBike = async () => {
    const updates = {
      bike_make: bikeForm.bike_make,
      bike_model: bikeForm.bike_model,
      bike_year: bikeForm.bike_year ? parseInt(bikeForm.bike_year) : null
    };

    const result = await updateProfile(updates);
    if (result.success) {
      await getProfile(); // Refresh user data to reflect changes
      setBikeModalVisible(false);
      Alert.alert('Success', 'Bike information updated successfully');
    } else {
      Alert.alert('Error', result.error || 'Failed to update bike information');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: 'transparent' }]}>
      <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />
      <LinearGradient
        colors={['#1a1a2e', '#16213e', '#0f3460']}
        style={{ flex: 1 }}
      >
        <ScrollView style={styles.scrollView}>
        
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.avatarContainer}>
            <User size={40} color={COLORS.primary} />
          </View>
          <View>
            <Text style={styles.username}>{user?.profile?.username || 'User'}</Text>
            <Text style={styles.rank}>{userStats.communityRank}</Text>
            <View style={styles.status}>
              <View style={styles.statusOnline}></View>
              <Text style={styles.statusText}>Online</Text>
            </View>
          </View>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statsRow}>
            <View style={[styles.card, styles.statCard, styles.cardCol2]}>
              <Text style={[styles.statValue, { color: COLORS.primary }]}>
                {userStats.totalMiles.toLocaleString()}
              </Text>
              <Text style={styles.statLabel}>Total Miles</Text>
            </View>
            <View style={[styles.card, styles.statCard, styles.cardCol2]}>
              <Text style={[styles.statValue, { color: COLORS.success }]}>
                {userStats.routesCompleted}
              </Text>
              <Text style={styles.statLabel}>Routes Complete</Text>
            </View>
          </View>
          <View style={[styles.card, styles.safetyScoreCard]}>
            <View style={styles.safetyScoreHeader}>
              <Shield size={24} color={COLORS.success} />
              <View style={styles.safetyScoreTextContainer}>
                <Text style={styles.safetyScoreTitle}>Safety Score</Text>
                <Text style={styles.safetyScoreSubtitle}>Excellent rating</Text>
              </View>
            </View>
            <Text style={[styles.safetyScoreValue, { color: COLORS.success }]}>
              {userStats.safetyScore}%
            </Text>
          </View>
        </View>

        {/* Achievements */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Achievements</Text>
          <View style={styles.achievementsGrid}>
            {achievements.slice(0, 4).map((achievement, index) => (
              <View 
                key={index} 
                style={[
                  styles.card, 
                  styles.achievementCard, 
                  !achievement.earned && styles.achievementLocked
                ]}
              >
                <Award 
                  size={24} 
                  color={achievement.earned ? COLORS.warning : COLORS.textSecondary} 
                  fill={achievement.earned ? COLORS.warning : 'none'}
                  style={styles.achievementIcon}
                />
                <Text style={styles.achievementName}>{achievement.name}</Text>
                <Text style={styles.achievementDescription}>{achievement.description}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Settings Groups */}
        <View style={styles.section}>
          {settingsGroups.map((group, groupIndex) => {
            const GroupIcon = group.icon;
            const isExpanded = expandedGroups[groupIndex];
            return (
              <View key={groupIndex} style={[styles.card, styles.settingsCard]}>
                <TouchableOpacity
                  style={styles.settingsGroupHeader}
                  onPress={() => setExpandedGroups(prev => ({ ...prev, [groupIndex]: !prev[groupIndex] }))}
                >
                  <GroupIcon size={24} color={COLORS.primary} />
                  <Text style={styles.settingsGroupTitle}>{group.title}</Text>
                  {isExpanded ? (
                    <ChevronDown size={20} color={COLORS.textSecondary} />
                  ) : (
                    <ChevronRight size={20} color={COLORS.textSecondary} />
                  )}
                </TouchableOpacity>
                {isExpanded && group.items.map((item, itemIndex) => (
                  <TouchableOpacity
                    key={itemIndex}
                    style={[
                      styles.settingsItem,
                      itemIndex < group.items.length - 1 && styles.settingsItemBorder
                    ]}
                    onPress={() => handleSettingPress(item)}
                  >
                    <View style={styles.settingsLabelContainer}>
                      <Text style={styles.settingsLabel}>{item.label}</Text>
                      {item.critical && (
                        <View style={styles.criticalBadge}>
                          <Text style={styles.criticalText}>Critical</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.settingsValueContainer}>
                      <Text style={styles.settingsValue}>{item.value}</Text>
                      <ChevronRight size={16} color={COLORS.textSecondary} />
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            );
          })}
        </View>

        {/* Bike Information */}
        <View style={styles.section}>
          <View style={[styles.card, styles.bikeInfoCard]}>
            <View style={styles.bikeInfoHeader}>
              <Bike size={24} color={COLORS.primary} />
              <Text style={styles.bikeInfoTitle}>My Bike</Text>
              <TouchableOpacity onPress={handleEditBike} style={styles.editButton}>
                <Edit size={20} color={COLORS.primary} />
              </TouchableOpacity>
            </View>
            <View style={styles.bikeInfoGrid}>
              <View style={styles.bikeInfoItem}>
                <Text style={styles.bikeInfoLabel}>Make & Model</Text>
                <Text style={styles.bikeInfoValue}>{user?.profile?.bike_make && user?.profile?.bike_model ? `${user.profile.bike_make} ${user.profile.bike_model}` : 'Not set'}</Text>
              </View>
              <View style={styles.bikeInfoItem}>
                <Text style={styles.bikeInfoLabel}>Year</Text>
                <Text style={styles.bikeInfoValue}>{user?.profile?.bike_year || 'Not set'}</Text>
              </View>
              <View style={styles.bikeInfoItem}>
                <Text style={styles.bikeInfoLabel}>Mileage</Text>
                <Text style={styles.bikeInfoValue}>{user?.profile?.total_distance ? `${user.profile.total_distance} miles` : '0 miles'}</Text>
              </View>
              <View style={styles.bikeInfoItem}>
                <Text style={styles.bikeInfoLabel}>Last Service</Text>
                <Text style={styles.bikeInfoValue}>2 weeks ago</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Logout Button */}
        <View style={styles.section}>
          <TouchableOpacity
            style={[styles.card, styles.logoutButton]}
            onPress={handleLogout}
          >
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* Bike Edit Modal */}
        <Modal
          visible={bikeModalVisible}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setBikeModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Edit Bike Information</Text>
                <TouchableOpacity onPress={() => setBikeModalVisible(false)}>
                  <X size={24} color={COLORS.text} />
                </TouchableOpacity>
              </View>

              <View style={styles.modalBody}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Bike Make</Text>
                  <TextInput
                    style={styles.textInput}
                    value={bikeForm.bike_make}
                    onChangeText={(text) => setBikeForm(prev => ({ ...prev, bike_make: text }))}
                    placeholder="e.g., Honda"
                    placeholderTextColor={COLORS.textSecondary}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Bike Model</Text>
                  <TextInput
                    style={styles.textInput}
                    value={bikeForm.bike_model}
                    onChangeText={(text) => setBikeForm(prev => ({ ...prev, bike_model: text }))}
                    placeholder="e.g., CBR600RR"
                    placeholderTextColor={COLORS.textSecondary}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Year</Text>
                  <TextInput
                    style={styles.textInput}
                    value={bikeForm.bike_year}
                    onChangeText={(text) => setBikeForm(prev => ({ ...prev, bike_year: text }))}
                    placeholder="e.g., 2020"
                    placeholderTextColor={COLORS.textSecondary}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => setBikeModalVisible(false)}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalButton, styles.saveButton]}
                  onPress={handleSaveBike}
                >
                  <Text style={styles.saveButtonText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Emergency Contacts Modal */}
        <Modal
          visible={emergencyModalVisible}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setEmergencyModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Emergency Contacts</Text>
                <TouchableOpacity onPress={() => setEmergencyModalVisible(false)}>
                  <X size={24} color={COLORS.text} />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody}>
                {/* Existing Contacts */}
                {emergencyContacts.map((contact) => (
                  <View key={contact.id} style={styles.contactItem}>
                    <View style={styles.contactInfo}>
                      <Text style={styles.contactName}>{contact.name}</Text>
                      <Text style={styles.contactPhone}>{contact.phone}</Text>
                      <Text style={styles.contactRelationship}>{contact.relationship}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => handleRemoveEmergencyContact(contact.id)}
                      style={styles.removeButton}
                    >
                      <X size={20} color={COLORS.danger} />
                    </TouchableOpacity>
                  </View>
                ))}

                {/* Add New Contact Form */}
                <View style={styles.addContactForm}>
                  <Text style={styles.addContactTitle}>Add New Contact</Text>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Name</Text>
                    <TextInput
                      style={styles.textInput}
                      value={newContact.name}
                      onChangeText={(text) => setNewContact(prev => ({ ...prev, name: text }))}
                      placeholder="Contact name"
                      placeholderTextColor={COLORS.textSecondary}
                    />
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Phone</Text>
                    <TextInput
                      style={styles.textInput}
                      value={newContact.phone}
                      onChangeText={(text) => setNewContact(prev => ({ ...prev, phone: text }))}
                      placeholder="+1 (555) 123-4567"
                      placeholderTextColor={COLORS.textSecondary}
                      keyboardType="phone-pad"
                    />
                  </View>
                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Relationship</Text>
                    <TextInput
                      style={styles.textInput}
                      value={newContact.relationship}
                      onChangeText={(text) => setNewContact(prev => ({ ...prev, relationship: text }))}
                      placeholder="e.g., Wife, Brother"
                      placeholderTextColor={COLORS.textSecondary}
                    />
                  </View>
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => setEmergencyModalVisible(false)}
                >
                  <Text style={styles.cancelButtonText}>Close</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalButton, styles.saveButton]}
                  onPress={handleAddEmergencyContact}
                >
                  <Text style={styles.saveButtonText}>Add Contact</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </ScrollView>
      </LinearGradient>
    </SafeAreaView>
  );
};

// --- Stylesheet ---
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    paddingBottom: 20,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
  },
  // Header styles
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  avatarContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primary,
    opacity: 0.2,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  username: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  rank: {
    fontSize: 16,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  statusOnline: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.success,
    marginRight: 8,
  },
  statusText: {
    fontSize: 14,
    color: COLORS.success,
  },
  // Stats cards styles
  statsContainer: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  statCard: {
    padding: 16,
    flex: 1,
  },
  cardCol2: {
    marginHorizontal: 6,
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  statLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  safetyScoreCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  safetyScoreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  safetyScoreTextContainer: {
    marginLeft: 12,
  },
  safetyScoreTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  safetyScoreSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  safetyScoreValue: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  // Achievements styles
  section: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 12,
  },
  achievementsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  achievementCard: {
    width: '48%',
    marginBottom: 12,
    alignItems: 'center',
    padding: 12,
  },
  achievementLocked: {
    opacity: 0.5,
  },
  achievementIcon: {
    marginBottom: 8,
  },
  achievementName: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    color: COLORS.text,
  },
  achievementDescription: {
    fontSize: 12,
    textAlign: 'center',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  // Settings styles
  settingsCard: {
    marginBottom: 16,
    padding: 16,
  },
  settingsGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  settingsGroupTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginLeft: 12,
  },
  settingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  settingsItemBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#333333',
  },
  settingsLabelContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingsLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.text,
  },
  criticalBadge: {
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: COLORS.danger,
    opacity: 0.2,
  },
  criticalText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: 'bold',
  },
  settingsValueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingsValue: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginRight: 8,
  },
  // Bike info styles
  bikeInfoCard: {
    padding: 16,
  },
  bikeInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  bikeInfoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginLeft: 12,
  },
  bikeInfoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  bikeInfoItem: {
    width: '48%',
    marginBottom: 12,
  },
  bikeInfoLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  bikeInfoValue: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
    marginTop: 4,
  },
  // Logout button styles
  logoutButton: {
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    paddingVertical: 16,
  },
  logoutButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    width: '90%',
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#333333',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  modalBody: {
    padding: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.text,
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: COLORS.background,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: '#333333',
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#333333',
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 8,
  },
  cancelButton: {
    backgroundColor: COLORS.textSecondary,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  editButton: {
    marginLeft: 'auto',
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    marginBottom: 8,
  },
  contactInfo: {
    flex: 1,
  },
  contactName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  contactPhone: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  contactRelationship: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  removeButton: {
    padding: 8,
  },
  addContactForm: {
    marginTop: 20,
  },
  addContactTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 16,
  },
});

export default ProfileScreen;
