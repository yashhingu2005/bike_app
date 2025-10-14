import { View, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

export default function RouteDetails() {
  return (
    <LinearGradient
      colors={['#1a1a2e', '#16213e', '#0f3460']}
      style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}
    >
      <Text style={{ color: '#E0E0E0' }}>Route Details Modal</Text>
    </LinearGradient>
  );
}
