import React, { useState, useEffect, memo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
  Alert,
  Platform,
  KeyboardAvoidingView,
  TextInput,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext.js';
import { supabase } from '../lib/supabase.ts';
import { useForm, Controller } from 'react-hook-form';
import { GoogleGenerativeAI } from '@google/generative-ai';

const { width } = Dimensions.get('window');

function Routes({ onScreenChange }) {
  const router = useRouter();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('discover');
  const [savedRoutes, setSavedRoutes] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creatingRoute, setCreatingRoute] = useState(false);
  const [mapModalVisible, setMapModalVisible] = useState(false);
  const [locationType, setLocationType] = useState('start');
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [userStats, setUserStats] = useState({
    totalRides: 0,
    totalMiles: 0,
    averageRating: 0,
  });

  const { control, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm({
    defaultValues: {
      title: '',
      description: '',
      start_location_name: '',
      end_location_name: '',
      distance: '',
      estimated_duration: '',
      difficulty_level: 'Easy',
      start_location: null,
      end_location: null,
    }
  });

  const watchedStartLocation = watch('start_location');
  const watchedEndLocation = watch('end_location');

  const getDifficultyColor = (difficultyLvl) => {
    switch (difficultyLvl) {
      case 'Easy': return '#4CAF50';
      case 'Moderate': return '#FF9800';
      case 'Hard': return '#F44336';
      default: return '#9CA3AF';
    }
  };

  const getDifficultyBgColor = (difficultyLvl) => {
    switch (difficultyLvl) {
      case 'Easy': return 'rgba(76, 175, 80, 0.15)';
      case 'Moderate': return 'rgba(255, 152, 0, 0.15)';
      case 'Hard': return 'rgba(244, 67, 54, 0.15)';
      default: return 'rgba(156, 163, 175, 0.15)';
    }
  };

  const renderStars = (rating) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Ionicons
        key={i}
        name={i < Math.floor(rating) ? "star" : "star-outline"}
        size={14}
        color={i < Math.floor(rating) ? "#FF9800" : "#6B7280"}
      />
    ));
  };

  useEffect(() => {
    fetchRoutes();
    fetchUserStats();
  }, []);

  const fetchRoutes = async () => {
    try {
      const { data, error } = await supabase.from('routes').select(`*, route_ratings(rating)`).order('created_at', { ascending: false });
      if (error) throw error;
      const routesWithStats = (data || []).map(route => ({
        ...route,
        stats: { average_rating: route.route_ratings?.length > 0 ? route.route_ratings.reduce((sum, r) => sum + r.rating, 0) / route.route_ratings.length : 0 }
      }));
      setRoutes(routesWithStats);
    } catch (error) {
      console.error('Fetch routes error:', error);
      Alert.alert('Error', 'Failed to fetch routes');
    } finally {
      setLoading(false);
    }
  };

  const fetchUserStats = async () => {
    if (!user) return;
    try {
      const { data: profile, error: profileError } = await supabase.from('profiles').select('total_rides, total_distance').eq('id', user.id).single();
      if (profileError) throw profileError;

      const { data: ratings, error: ratingsError } = await supabase.from('route_ratings').select('rating').eq('user_id', user.id);
      if (ratingsError) throw ratingsError;

      const averageRating = ratings?.length > 0 ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length : 0;
      setUserStats({
        totalRides: profile?.total_rides || 0,
        totalMiles: profile?.total_distance || 0,
        averageRating: Math.round(averageRating * 10) / 10,
      });
    } catch (error) {
      console.error('Fetch user stats error:', error);
    }
  };

  const handleStartRoute = (routeId) => router.push('/(modals)/navigation');
  const handleSaveRoute = (route) => {
    if (!savedRoutes?.find(r => r.id === route.id)) {
      setSavedRoutes([...savedRoutes, route]);
    }
  };

  const handleMapClick = (event) => setSelectedLocation(event.nativeEvent.coordinates);

  const confirmLocation = () => {
    if (!selectedLocation) {
      Alert.alert('Error', 'Please select a location on the map');
      return;
    }
    const locationName = locationType === 'start' ? 'Selected Start Location' : 'Selected End Location';
    if (locationType === 'start') {
      setValue('start_location', selectedLocation);
      setValue('start_location_name', locationName);
    } else {
      setValue('end_location', selectedLocation);
      setValue('end_location_name', locationName);
    }
    setMapModalVisible(false);
    setSelectedLocation(null);
  };

  const calculateRouteWithGemini = async (startLocation, endLocation, startName, endName) => {
    try {
      const genAI = new GoogleGenerativeAI(process.env.EXPO_PUBLIC_GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

      const prompt = `Calculate the distance and duration for a motorcycle route from "${startName}" to "${endName}". Also determine the difficulty level based on typical road conditions, elevation changes, and traffic. Return only a JSON object with the following structure:
      {
        "distance": number (in kilometers),
        "duration": number (in minutes),
        "difficulty": "Easy" | "Moderate" | "Hard"
      }`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      throw new Error('Invalid response format');
    } catch (error) {
      console.error('Gemini API error:', error);
      // Fallback values
      return {
        distance: 10,
        duration: 30,
        difficulty: 'Moderate'
      };
    }
  };

  const onSubmit = async (data) => {
    if (!data.start_location_name || !data.end_location_name) {
      Alert.alert('Error', 'Please enter start and end location names');
      return;
    }
    setCreatingRoute(true);
    try {
      // Calculate route details using Gemini AI
      const routeDetails = await calculateRouteWithGemini(
        data.start_location,
        data.end_location,
        data.start_location_name,
        data.end_location_name
      );

      const { error } = await supabase.from('routes').insert({
        title: data.title,
        description: data.description,
        created_by: user.id,
        metadata: {
          difficulty_level: routeDetails.difficulty,
          distance: routeDetails.distance,
          estimated_duration: routeDetails.duration,
          scenic_rating: 3
        },
        route_data: {
          start_location: data.start_location || { latitude: 0, longitude: 0 },
          end_location: data.end_location || { latitude: 0, longitude: 0 },
          start_location_name: data.start_location_name,
          end_location_name: data.end_location_name,
          waypoints: []
        },
      });
      if (error) throw error;
      Alert.alert('Success', 'Route created successfully!');
      reset();
      setActiveTab('discover');
      fetchRoutes();
    } catch (error) {
      console.error('Create route error:', error);
      Alert.alert('Error', error.message || 'Failed to create route');
    } finally {
      setCreatingRoute(false);
    }
  };

  const GlassCard = ({ children, style }) => (
    <View style={[styles.glassCard, style]}>{children}</View>
  );

  const TabButton = ({ icon, label, isActive, onPress }) => (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.tabButton, isActive && styles.tabButtonActive]}
      activeOpacity={0.8}
    >
      <Ionicons name={icon} size={18} color={isActive ? "white" : "#9CA3AF"} />
      <Text style={[styles.tabButtonText, { color: isActive ? "white" : "#9CA3AF" }]}>{label}</Text>
    </TouchableOpacity>
  );

  const FormInput = ({ name, label, placeholder, multiline = false, keyboardType = 'default', icon }) => (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={styles.inputWrapper}>
        {icon && <Ionicons name={icon} size={20} color="#9CA3AF" style={styles.inputIcon} />}
        <Controller
          control={control}
          rules={{ required: `${label} is required` }}
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              style={[styles.input, multiline && styles.textArea]}
              placeholder={placeholder}
              placeholderTextColor="#9CA3AF"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
              multiline={multiline}
              keyboardType={keyboardType}
              textAlignVertical={multiline ? 'top' : 'center'}
            />
          )}
          name={name}
        />
      </View>
      {errors[name] && <Text style={styles.errorText}>{errors[name].message}</Text>}
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'android' ? 'padding' : 'height'}>
      <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.container}>
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.title}>Routes</Text>
            <TouchableOpacity style={styles.filterButton}>
              <View style={styles.filterButtonInner}>
                <Ionicons name="filter" size={20} color="white" />
              </View>
            </TouchableOpacity>
          </View>

          <View style={styles.tabContainer}>
            <View style={styles.tabBackground}>
              <TabButton icon="location-outline" label="Discover" isActive={activeTab === 'discover'} onPress={() => setActiveTab('discover')} />
              <TabButton icon="star-outline" label="Saved" isActive={activeTab === 'saved'} onPress={() => setActiveTab('saved')} />
              <TabButton icon="add-outline" label="Create" isActive={activeTab === 'create'} onPress={() => setActiveTab('create')} />
            </View>
          </View>

          <View style={styles.statsContainer}>
            <GlassCard style={styles.statCard}>
              <Text style={styles.statValue}>{userStats.totalRides}</Text>
              <Text style={styles.statLabel}>Routes{'\n'}Completed</Text>
            </GlassCard>
            <GlassCard style={styles.statCard}>
              <Text style={[styles.statValue, { color: '#4CAF50' }]}>{userStats.totalMiles}</Text>
              <Text style={styles.statLabel}>Miles Ridden</Text>
            </GlassCard>
            <GlassCard style={styles.statCard}>
              <Text style={[styles.statValue, { color: '#FF9800' }]}>{userStats.averageRating}</Text>
              <Text style={styles.statLabel}>Avg Rating</Text>
            </GlassCard>
          </View>

          <View style={styles.routesContainer}>
            {loading ? (
              <GlassCard style={styles.loadingCard}>
                <Text style={styles.loadingText}>Loading routes...</Text>
              </GlassCard>
            ) : (activeTab === 'saved' ? savedRoutes : routes).length === 0 ? (
              <GlassCard style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  {activeTab === 'saved' ? 'No saved routes yet' : 'No routes available'}
                </Text>
              </GlassCard>
            ) : (
              (activeTab === 'saved' ? savedRoutes : routes)?.map((route) => (
                <GlassCard key={route.id} style={styles.routeCard}>
                  <View style={styles.routeHeader}>
                    <View style={styles.routeHeaderLeft}>
                      <Text style={styles.routeName}>{route.title}</Text>
                      <View style={styles.ratingRow}>
                        <View style={styles.starsContainer}>
                          {renderStars(route.stats?.average_rating || 0)}
                        </View>
                        <Text style={styles.ratingText}>{route.stats?.average_rating || 0}</Text>
                      </View>
                    </View>
                    <View style={[styles.difficultyBadge, { backgroundColor: getDifficultyBgColor(route.metadata?.difficulty_level) }]}>
                      <Text style={[styles.difficultyText, { color: getDifficultyColor(route.metadata?.difficulty_level) }]}>
                        {route.metadata?.difficulty_level}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.routeStats}>
                    <View style={styles.statItem}>
                      <Ionicons name="location-outline" size={14} color="#9CA3AF" />
                      <Text style={styles.statItemText}>{route.metadata?.distance} km</Text>
                    </View>
                    <View style={styles.statItem}>
                      <Ionicons name="time-outline" size={14} color="#9CA3AF" />
                      <Text style={styles.statItemText}>{route.metadata?.estimated_duration} min</Text>
                    </View>
                  </View>
                  <Text style={styles.routeDescription}>{route.description}</Text>
                  <View style={styles.routeActions}>
                    <TouchableOpacity onPress={() => handleStartRoute(route.id)} style={styles.startButton} activeOpacity={0.8}>
                      <LinearGradient colors={['#00BCD4', '#0097A7']} style={styles.startButtonGradient}>
                        <Ionicons name="navigate" size={18} color="white" />
                        <Text style={styles.startButtonText}>Start Route</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleSaveRoute(route)} style={styles.favoriteButton} activeOpacity={0.8}>
                      <Ionicons
                        name={savedRoutes?.some(r => r.id === route.id) ? "star" : "star-outline"}
                        size={20}
                        color={savedRoutes?.some(r => r.id === route.id) ? "#FF9800" : "#9CA3AF"}
                      />
                    </TouchableOpacity>
                  </View>
                </GlassCard>
              ))
            )}
          </View>

          {activeTab === 'create' && (
            <View style={styles.createFormContainer}>
              <GlassCard style={styles.createFormCard}>
                <Text style={styles.formTitle}>Create New Route</Text>

                <FormInput
                  name="title"
                  label="Route Title"
                  placeholder="Enter route title"
                  icon="document-text-outline"
                />

                <FormInput
                  name="description"
                  label="Description"
                  placeholder="Describe your route"
                  multiline
                  icon="text-outline"
                />

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Difficulty Level</Text>
                  <Controller
                    control={control}
                    name="difficulty_level"
                    render={({ field: { onChange, value } }) => (
                      <View style={styles.difficultySelector}>
                        {['Easy', 'Moderate', 'Hard'].map((level) => (
                          <TouchableOpacity
                            key={level}
                            onPress={() => onChange(level)}
                            style={[styles.difficultyOption, value === level && styles.difficultyOptionSelected]}
                          >
                            <Text style={[styles.difficultyOptionText, value === level && styles.difficultyOptionTextSelected]}>
                              {level}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Start Location</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="flag-outline" size={20} color="#9CA3AF" style={styles.inputIcon} />
                    <Controller
                      control={control}
                      rules={{ required: 'Start location name is required' }}
                      render={({ field: { onChange, onBlur, value } }) => (
                        <TextInput
                          style={styles.input}
                          placeholder="Enter start location"
                          placeholderTextColor="#9CA3AF"
                          onBlur={onBlur}
                          onChangeText={onChange}
                          value={value}
                        />
                      )}
                      name="start_location_name"
                    />
                  </View>
                  {errors.start_location_name && <Text style={styles.errorText}>{errors.start_location_name.message}</Text>}
                  <TouchableOpacity
                    onPress={() => { setLocationType('start'); setMapModalVisible(true); }}
                    style={styles.locationButton}
                    activeOpacity={0.8}
                  >
                    <LinearGradient colors={['#00BCD4', '#0097A7']} style={styles.locationButtonGradient}>
                      <Ionicons name="map-outline" size={16} color="white" />
                      <Text style={styles.locationButtonText}>Select on Map</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>End Location</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="flag-sharp" size={20} color="#9CA3AF" style={styles.inputIcon} />
                    <Controller
                      control={control}
                      rules={{ required: 'End location name is required' }}
                      render={({ field: { onChange, onBlur, value } }) => (
                        <TextInput
                          style={styles.input}
                          placeholder="Enter end location"
                          placeholderTextColor="#9CA3AF"
                          onBlur={onBlur}
                          onChangeText={onChange}
                          value={value}
                        />
                      )}
                      name="end_location_name"
                    />
                  </View>
                  {errors.end_location_name && <Text style={styles.errorText}>{errors.end_location_name.message}</Text>}
                  <TouchableOpacity
                    onPress={() => { setLocationType('end'); setMapModalVisible(true); }}
                    style={styles.locationButton}
                    activeOpacity={0.8}
                  >
                    <LinearGradient colors={['#00BCD4', '#0097A7']} style={styles.locationButtonGradient}>
                      <Ionicons name="map-outline" size={16} color="white" />
                      <Text style={styles.locationButtonText}>Select on Map</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>



                <TouchableOpacity
                  onPress={handleSubmit(onSubmit)}
                  disabled={creatingRoute}
                  style={styles.submitButton}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={creatingRoute ? ['#9CA3AF', '#6B7280'] : ['#FF6B35', '#FF8E53']}
                    style={styles.submitButtonGradient}
                  >
                    <Text style={styles.submitButtonText}>
                      {creatingRoute ? 'Creating...' : 'Create Route'}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              </GlassCard>
            </View>
          )}

          {mapModalVisible && (
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Map Feature</Text>
                <TouchableOpacity onPress={() => setMapModalVisible(false)} style={styles.closeButton}>
                  <Ionicons name="close" size={24} color="white" />
                </TouchableOpacity>
              </View>
              <View style={styles.mapContainer}>
                <View style={styles.poorMessageContainer}>
                  <Ionicons name="sad-outline" size={64} color="#9CA3AF" />
                  <Text style={styles.poorMessageTitle}>This feature requires paid API of Google Maps</Text>
                  <Text style={styles.poorMessageSubtitle}>and I'm poor :(</Text>
                </View>
              </View>
            </View>
          )}

          <View style={styles.bottomSpacer} />
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

export default memo(Routes);

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 48, paddingBottom: 16 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#FFFFFF' },
  filterButton: { width: 40, height: 40 },
  filterButtonInner: { flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', alignItems: 'center', justifyContent: 'center' },
  tabContainer: { paddingHorizontal: 24, marginBottom: 24 },
  tabBackground: { flexDirection: 'row', backgroundColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 12, padding: 4 },
  tabButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 8, gap: 8 },
  tabButtonActive: { backgroundColor: '#00BCD4' },
  tabButtonText: { fontSize: 14, fontWeight: '500' },
  statsContainer: { flexDirection: 'row', paddingHorizontal: 24, marginBottom: 24, gap: 12 },
  statCard: { flex: 1, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 8, justifyContent: 'center' },
  statValue: { fontSize: 24, fontWeight: 'bold', color: '#00BCD4', marginBottom: 4 },
  statLabel: { fontSize: 12, color: '#9CA3AF', textAlign: 'center', lineHeight: 16 },
  routesContainer: { paddingHorizontal: 24, gap: 16 },
  routeCard: { padding: 20 },
  routeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  routeHeaderLeft: { flex: 1, gap: 8 },
  routeName: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  starsContainer: { flexDirection: 'row', gap: 2 },
  ratingText: { fontSize: 14, color: '#9CA3AF' },
  difficultyBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, alignSelf: 'flex-start' },
  difficultyText: { fontSize: 12, fontWeight: '500' },
  routeStats: { flexDirection: 'row', gap: 16, marginBottom: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 12 },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statItemText: { fontSize: 14, color: '#9CA3AF' },
  routeDescription: { fontSize: 14, color: '#9CA3AF', lineHeight: 20, marginBottom: 16 },
  routeActions: { flexDirection: 'row', gap: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 16 },
  startButton: { flex: 1 },
  startButtonGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 12, gap: 8 },
  startButtonText: { fontSize: 16, fontWeight: '600', color: 'white' },
  favoriteButton: { width: 48, height: 48, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  createFormContainer: { paddingHorizontal: 24, marginTop: 16, paddingBottom: 16 },
  createFormCard: { padding: 24 },
  formTitle: { fontSize: 20, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 24, textAlign: 'center' },
  inputGroup: { marginBottom: 20 },
  inputLabel: { fontSize: 16, fontWeight: '500', color: '#E5E7EB', marginBottom: 8 },
  input: { flex: 1, fontSize: 16, color: '#FFFFFF', paddingHorizontal: 16 },
  inputWrapper: { position: 'relative', flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', minHeight: 48 },
  inputIcon: { position: 'absolute', left: 16, zIndex: 1 },
  textArea: { height: 80, textAlignVertical: 'top' },
  difficultySelector: { flexDirection: 'row', gap: 8 },
  difficultyOption: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', alignItems: 'center' },
  difficultyOptionSelected: { backgroundColor: '#00BCD4', borderColor: '#00BCD4' },
  difficultyOptionText: { fontSize: 14, fontWeight: '500', color: '#9CA3AF' },
  difficultyOptionTextSelected: { color: '#FFFFFF' },
  inputRow: { flexDirection: 'row', gap: 12 },
  submitButton: { marginTop: 16 },
  submitButtonGradient: { paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  submitButtonText: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF' },
  glassCard: { backgroundColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.1)' },
  loadingCard: { padding: 40, alignItems: 'center' },
  loadingText: { fontSize: 16, color: '#9CA3AF' },
  emptyCard: { padding: 40, alignItems: 'center' },
  emptyText: { fontSize: 16, color: '#9CA3AF', textAlign: 'center' },
  bottomSpacer: { height: 100 },
  modalContainer: { flex: 1, backgroundColor: '#1a1a2e' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 48, paddingBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: '#FFFFFF' },
  closeButton: { padding: 8 },
  mapContainer: { flex: 1 },
  map: { flex: 1 },
  modalFooter: { flexDirection: 'row', padding: 16, gap: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', backgroundColor: '#1a1a2e' },
  cancelButton: { flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.1)', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  cancelButtonText: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
  confirmButton: { flex: 1 },
  confirmButtonGradient: { paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  confirmButtonText: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
  locationButton: { borderRadius: 12, overflow: 'hidden', marginTop: 12 },
  locationButtonGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, gap: 8 },
  locationButtonText: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
  errorText: { fontSize: 12, color: '#F44336', marginTop: 4 },
  poorMessageContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  poorMessageTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF', textAlign: 'center', marginTop: 20 },
  poorMessageSubtitle: { fontSize: 16, color: '#9CA3AF', textAlign: 'center', marginTop: 10 },
});
