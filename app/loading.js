import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';

const { height, width } = Dimensions.get('window');

// --- Color/Theme Constants (Matching HomePage Gradient) ---
const COLORS = {
  backgroundStart: '#1a1a2e',
  backgroundEnd: '#0f3460',
  primary: '#007AFF', // Primary blue (from ProfileScreen) for progress bar
  text: '#FFFFFF',
  textSecondary: '#9CA3AF',
  cardBackground: 'rgba(255, 255, 255, 0.2)', // For the progress bar track
  muted: 'rgba(255, 255, 255, 0.3)', // For the loading dots
};

// --- Main LoadingScreen Component ---
const LoadingScreen = () => {
  const [progress, setProgress] = useState(0);
  const [showLogo, setShowLogo] = useState(false);

  useEffect(() => {
    // Show Logo immediately
    setShowLogo(true);

    // 3. Simulate Loading Progress
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          // 4. Completion: Wait 0.5 seconds then navigate to login
          setTimeout(() => router.replace("/(auth)/login"), 500);
          return 100;
        }
        return prev + 2;
      });
    }, 50);

    return () => {
      clearInterval(interval);
    };
  }, []);

  // Dynamic style for the logo transition (Replaces Tailwind transition)
  const logoStyle = useMemo(() => ({
    opacity: showLogo ? 1 : 0,
    transform: [{ translateY: showLogo ? 0 : 16 }],
  }), [showLogo]);

  // Dynamic style for the progress bar width
  const progressBarWidth = `${progress}%`;

  // --- Render Component ---
  return (
    <LinearGradient
      colors={[COLORS.backgroundStart, COLORS.backgroundEnd]}
      style={styles.container}
    >
      <StatusBar barStyle="light-content" backgroundColor={COLORS.backgroundStart} />
      
      {/* Motorcycle Animation */}
      <View style={styles.motorcycleContainer}>
        {/* Image removed as requested */}
      </View>

      {/* App Logo */}
      <View style={[styles.logoContainer, logoStyle]}>
        <Text style={styles.appName}>
          RideGuard
        </Text>
        <Text style={styles.tagline}>
          Your Riding Companion
        </Text>
      </View>

      {/* Loading Progress */}
      <View style={styles.progressContainer}>
        {/* Progress Bar Track */}
        <View style={styles.progressBarTrack}>
          <View 
            style={[
              styles.progressBarFill, 
              { width: progressBarWidth }
            ]}
          />
        </View>
        
        {/* Loading Dots */}
        <View style={styles.loadingDotsWrapper}>
          {[0, 1, 2].map((index) => (
            <View
              key={index}
              style={[
                styles.loadingDot,
                (progress > index * 33) ? styles.loadingDotActive : styles.loadingDotInactive,
                // Note: Complex CSS animations (pulse-glow/delay) are omitted here,
                // as they require advanced libraries or native code. Simple color change is used.
              ]}
            />
          ))}
        </View>
      </View>
    </LinearGradient>
  );
};

// --- Stylesheet ---
const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
  },
  // Motorcycle styles
  motorcycleContainer: {
    position: 'relative',
    width: width * 0.8, // max-w-md
    marginBottom: 32,
    overflow: 'hidden', // to hide the initial translateY offset
    alignItems: 'center',
  },
  motorcycleImage: {
    width: 256, // w-64
    height: 128, // h-32
    tintColor: COLORS.text, // Simulates 'filter brightness-0 invert' for a white/light image
    opacity: 0, // Initial state for animation
    transform: [{ translateY: 100 }], // Initial state for animation
    transitionProperty: 'opacity, transform',
    transitionDuration: '500ms',
  },
  // Logo styles
  logoContainer: {
    alignItems: 'center',
    transitionProperty: 'opacity, transform',
    transitionDuration: '500ms',
  },
  appName: {
    fontSize: 36,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  tagline: {
    color: COLORS.textSecondary,
    fontSize: 18,
  },
  // Progress bar styles
  progressContainer: {
    position: 'absolute',
    bottom: 64,
    left: 32,
    right: 32,
  },
  progressBarTrack: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 999, // rounded-full
    height: 8,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: COLORS.primary, // bg-gradient-primary
    borderRadius: 999,
    transitionProperty: 'width',
    transitionDuration: '300ms',
    // We rely on React's state update for the "ease-out" feel
  },
  loadingDotsWrapper: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
    gap: 8, // space-x-2
  },
  loadingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    transitionProperty: 'background-color',
    transitionDuration: '300ms',
  },
  loadingDotActive: {
    backgroundColor: COLORS.primary,
  },
  loadingDotInactive: {
    backgroundColor: COLORS.muted,
  },
});

export default LoadingScreen;