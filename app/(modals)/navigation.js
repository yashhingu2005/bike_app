import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  StatusBar,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { DeviceMotion } from 'expo-sensors';

const { width, height } = Dimensions.get('window');

const NavigationScreen = () => {
  const router = useRouter();

  const [isMuted, setIsMuted] = useState(false);
  const [currentSpeed, setCurrentSpeed] = useState(45);
  const [speedLimit] = useState(55);
  const [motionData, setMotionData] = useState({ acceleration: { x: 0, y: 0, z: 0 } });
  const [hardBrakingDetected, setHardBrakingDetected] = useState(false);

  const navigationData = {
    nextTurn: 'Turn right onto Highway 101',
    distance: '0.3 mi',
    eta: '2:35 PM',
    remaining: '12 min',
    totalDistance: '8.4 miles'
  };

  useEffect(() => {
    let subscription;

    const startMotionTracking = async () => {
      try {
        await DeviceMotion.setUpdateInterval(100); // Update every 100ms
        subscription = DeviceMotion.addListener((motionData) => {
          setMotionData(motionData);

          // Detect hard braking (sudden deceleration)
          const deceleration = Math.abs(motionData.acceleration.x) + Math.abs(motionData.acceleration.y);
          if (deceleration > 15 && !hardBrakingDetected) { // Threshold for hard braking
            setHardBrakingDetected(true);
          
          }

          // Detect crash (sudden impact)
          const totalAcceleration = Math.sqrt(
            motionData.acceleration.x ** 2 +
            motionData.acceleration.y ** 2 +
            motionData.acceleration.z ** 2
          );
          if (totalAcceleration > 25) { // Threshold for crash detection
            console.log('Crash detected! Total acceleration:', totalAcceleration);
            router.push('/(modals)/emergency');
          }
        });
      } catch (error) {
        console.error('Motion tracking error:', error);
      }
    };

    startMotionTracking();

    return () => {
      if (subscription) {
        subscription.remove();
      }
    };
  }, [hardBrakingDetected, router]);

  // Simulate speed changes based on motion (for demo purposes)
  useEffect(() => {
    const interval = setInterval(() => {
      const acceleration = Math.abs(motionData.acceleration.x) + Math.abs(motionData.acceleration.y);
      if (acceleration > 2) {
        setCurrentSpeed(prev => Math.max(0, prev + Math.round(acceleration * 2)));
      } else {
        setCurrentSpeed(prev => Math.max(0, prev - 1));
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [motionData]);

  const MapControl = ({ children, onPress, style }) => (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.mapControl, style]}
      activeOpacity={0.8}
    >
      <View style={styles.mapControlInner}>
        {children}
      </View>
    </TouchableOpacity>
  );

  const GlassCard = ({ children, style }) => (
    <View style={[styles.glassCard, style]}>
      {children}
    </View>
  );

  const RouteMap = () => (
    <View style={styles.mapContainer}>
      <Svg width={width} height={height} viewBox="0 0 400 800" style={styles.routeSvg}>
        {/* Route line */}
        <Path
          d="M 50 700 Q 200 600 350 500 Q 300 400 200 300 Q 100 200 300 100"
          stroke="#00BCD4"
          strokeWidth="4"
          fill="none"
        />
        {/* Current position */}
        <Circle cx="50" cy="700" r="8" fill="#00BCD4" />
      </Svg>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />
      
      {/* Map Background */}
      <LinearGradient
        colors={['#1a1a2e', '#16213e', '#0f3460']}
        style={styles.mapBackground}
      >
        {/* Simulated Map */}
        <RouteMap />
      </LinearGradient>

      {/* Top Controls */}
      <View style={styles.topControls}>
        <MapControl onPress={() => router.push('/home')}>
          <Ionicons name="home-outline" size={24} color="white" />
        </MapControl>
        
        <MapControl onPress={() => setIsMuted(!isMuted)}>
          <Ionicons 
            name={isMuted ? "volume-mute-outline" : "volume-high-outline"} 
            size={24} 
            color="white" 
          />
        </MapControl>
      </View>

      {/* Speed Display */}
      <View style={styles.speedContainer}>
        <GlassCard style={styles.speedCard}>
          <Text style={styles.speedValue}>{currentSpeed}</Text>
          <Text style={styles.speedUnit}>mph</Text>
          <Text style={styles.speedLimit}>Limit: {speedLimit}</Text>
        </GlassCard>
      </View>

      {/* Turn Instructions */}
      <View style={styles.turnInstructionsContainer}>
        <GlassCard style={styles.turnCard}>
          <View style={styles.turnContent}>
            <View style={styles.turnIconContainer}>
              <LinearGradient
                colors={['#00BCD4', '#0097A7']}
                style={styles.turnIconBackground}
              >
                <Ionicons name="arrow-forward" size={32} color="white" />
              </LinearGradient>
            </View>
            <View style={styles.turnTextContainer}>
              <Text style={styles.turnInstruction}>
                {navigationData.nextTurn}
              </Text>
              <Text style={styles.turnDistance}>
                in {navigationData.distance}
              </Text>
            </View>
          </View>
        </GlassCard>
      </View>

      {/* Bottom Info Panel */}
      <View style={styles.bottomInfoContainer}>
        <GlassCard style={styles.bottomInfoCard}>
          <View style={styles.bottomInfoContent}>
            <View style={styles.etaSection}>
              <Ionicons name="time-outline" size={20} color="#4CAF50" />
              <View style={styles.etaText}>
                <Text style={styles.etaValue}>ETA {navigationData.eta}</Text>
                <Text style={styles.etaRemaining}>
                  {navigationData.remaining} remaining
                </Text>
              </View>
            </View>
            <View style={styles.distanceSection}>
              <Text style={styles.totalDistance}>{navigationData.totalDistance}</Text>
              <Text style={styles.totalLabel}>total</Text>
            </View>
          </View>
        </GlassCard>
      </View>

      {/* Emergency Button */}
      <View style={styles.emergencyContainer}>
        <TouchableOpacity
          onPress={() => router.push('./')}
          style={styles.emergencyButton}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={['#FF4444', '#CC0000']}
            style={styles.emergencyGradient}
          >
            <Ionicons name="flash" size={24} color="white" />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
  },
  mapBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  mapContainer: {
    flex: 1,
    opacity: 0.6,
  },
  routeSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  topControls: {
    position: 'absolute',
    top: 48,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  mapControl: {
    width: 48,
    height: 48,
  },
  mapControlInner: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  speedContainer: {
    position: 'absolute',
    top: 48,
    right: 16,
    zIndex: 10,
  },
  speedCard: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    minWidth: 80,
  },
  speedValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#00BCD4',
  },
  speedUnit: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  speedLimit: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  turnInstructionsContainer: {
    position: 'absolute',
    top: height * 0.33,
    left: 16,
    right: 16,
    zIndex: 10,
  },
  turnCard: {
    padding: 24,
  },
  turnContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  turnIconContainer: {
    marginRight: 16,
  },
  turnIconBackground: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  turnTextContainer: {
    flex: 1,
  },
  turnInstruction: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  turnDistance: {
    fontSize: 18,
    color: '#00BCD4',
    fontWeight: '600',
  },
  bottomInfoContainer: {
    position: 'absolute',
    bottom: 100,
    left: 16,
    right: 16,
    zIndex: 10,
  },
  bottomInfoCard: {
    padding: 16,
  },
  bottomInfoContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  etaSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  etaText: {
    marginLeft: 12,
  },
  etaValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  etaRemaining: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  distanceSection: {
    alignItems: 'flex-end',
  },
  totalDistance: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  totalLabel: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  emergencyContainer: {
    position: 'absolute',
    bottom: 140,
    right: 16,
    zIndex: 20,
  },
  emergencyButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  emergencyGradient: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  glassCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});

export default NavigationScreen;