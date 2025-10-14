import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { useRouter } from 'expo-router';

const { width } = Dimensions.get('window');

const HomePage = ({ onScreenChange }) => {
  const router = useRouter();
  const [weather, setWeather] = useState({
    temp: 72,
    condition: 'Partly Cloudy',
    windSpeed: 12,
    visibility: 10
  });
  const [ridingTips, setRidingTips] = useState([]);
  const [loading, setLoading] = useState(true);

  // API Keys - replace with your actual keys
  const OPENWEATHER_API_KEY = 'c352187a7400d4cbd06e1dfc97df5ea8';
  const GEMINI_API_KEY = 'AIzaSyA51Hg-pfBaGe9zHWzf2nFev0RwD8Yci5A';

  useEffect(() => {
    fetchWeather();
    fetchRidingTips();
  }, []);

  const fetchWeather = async () => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Location permission is required for weather');
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;

      console.log('Received location coordinates:', { latitude, longitude });

      const response = await fetch(
        `https://api.openweathermap.org/data/2.5/weather?lat=${latitude}&lon=${longitude}&appid=${OPENWEATHER_API_KEY}&units=imperial`
      );
      const data = await response.json();

      console.log('Weather API response:', data);

      if (data.main && data.weather && data.weather[0]) {
        setWeather({
          temp: Math.round(data.main.temp),
          condition: data.weather[0].main,
          windSpeed: Math.round(data.wind.speed),
          visibility: Math.round(data.visibility / 1609) // convert meters to miles
        });
      } else {
        console.error('Invalid weather data structure:', data);
        Alert.alert('Weather Error', 'Unable to fetch weather data. Please check your API key.');
      }
    } catch (error) {
      console.error('Weather fetch error:', error);
    }
  };

  const fetchRidingTips = async () => {
    try {
      const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

      const prompt = `Generate 3 concise riding tips for motorcycle safety and gear recommendations. Format as JSON array with objects having 'icon' (Ionicons name) and 'tip' (short text). Icons should be relevant like 'shield-outline', 'eye-outline', 'water-outline', etc.`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      // Parse the JSON response
      const tips = JSON.parse(text.replace(/```json\n?|\n?```/g, ''));
      setRidingTips(tips);
    } catch (error) {
      console.error('Gemini API error:', error);
      // Fallback tips
      setRidingTips([
        { icon: 'shield-outline', tip: 'Wear protective gear' },
        { icon: 'eye-outline', tip: 'Stay alert' },
        { icon: 'water-outline', tip: 'Stay hydrated' }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const StatusIndicator = () => (
    <View style={styles.statusIndicator}>
      <View style={styles.statusDot} />
    </View>
  );

  const GlassCard = ({ children, style, onPress }) => (
    <TouchableOpacity 
      style={[styles.glassCard, style]} 
      onPress={onPress}
      activeOpacity={onPress ? 0.8 : 1}
    >
      {children}
    </TouchableOpacity>
  );

  return (
    <LinearGradient
      colors={['#1a1a2e', '#16213e', '#0f3460']}
      style={styles.container}
    >
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <View>
              <Text style={styles.greeting}>Good Morning, Rider</Text>
              <Text style={styles.subtitle}>Ready for your next adventure?</Text>
            </View>
            <StatusIndicator />
          </View>
        </View>

        {/* Quick Start Ride Button */}
        <View style={styles.quickStartContainer}>
          <TouchableOpacity
            onPress={() => router.push('/(modals)/navigation')}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={['#00BCD4', '#0097A7']}
              style={styles.quickStartButton}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Ionicons name="play" size={28} color="white" />
              <Text style={styles.quickStartText}>Start Quick Ride</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Weather Widget */}
        <View style={styles.section}>
          <GlassCard style={styles.weatherCard}>
            <View style={styles.weatherContent}>
              <View style={styles.weatherLeft}>
                <Ionicons name="partly-sunny-outline" size={32} color="#00BCD4" />
                <View style={styles.weatherInfo}>
                  <Text style={styles.weatherCondition}>{weather.condition}</Text>
                  <Text style={styles.weatherDescription}>Perfect riding weather</Text>
                </View>
              </View>
              <View style={styles.weatherRight}>
                <Text style={styles.temperature}>{weather.temp}°F</Text>
                <View style={styles.windInfo}>
                  <Ionicons name="leaf-outline" size={16} color="#9CA3AF" />
                  <Text style={styles.windText}>{weather.windSpeed} mph</Text>
                </View>
              </View>
            </View>
          </GlassCard>
        </View>

        {/* Riding Tips */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Riding Tips</Text>
          <View style={styles.tipsContainer}>
            {ridingTips.map((tip, index) => (
              <GlassCard key={index} style={styles.tipCard}>
                <View style={styles.tipContent}>
                  <Ionicons name={tip.icon} size={24} color="#00BCD4" />
                  <Text style={styles.tipText}>{tip.tip}</Text>
                </View>
              </GlassCard>
            ))}
          </View>
        </View>
      </ScrollView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 48,
    paddingBottom: 24,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  greeting: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#9CA3AF',
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(76, 175, 80, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
  },
  quickStartContainer: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  quickStartButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    borderRadius: 16,
    shadowColor: '#00BCD4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  quickStartText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
    marginLeft: 12,
  },
  section: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  lastSection: {
    marginBottom: 100, // Space for bottom navigation
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  glassCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 16,
  },
  weatherCard: {
    padding: 16,
  },
  weatherContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weatherLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  weatherInfo: {
    marginLeft: 12,
  },
  weatherCondition: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  weatherDescription: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  weatherRight: {
    alignItems: 'flex-end',
  },
  temperature: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  windInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  windText: {
    fontSize: 14,
    color: '#9CA3AF',
    marginLeft: 4,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickActionCard: {
    flex: 1,
    marginHorizontal: 4,
  },
  actionCardContent: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 12,
  },
  actionLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FFFFFF',
    marginTop: 8,
    textAlign: 'center',
  },
  tipsContainer: {
    gap: 12,
  },
  tipCard: {
    padding: 16,
  },
  tipContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tipText: {
    fontSize: 16,
    color: '#FFFFFF',
    marginLeft: 12,
    flex: 1,
  },
});

export default HomePage;
