import { Stack } from "expo-router";
import { AuthProvider } from "./context/AuthContext";

export default function RootLayout() {
  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false }}>
        {/* Initial route - handles authentication check */}
        <Stack.Screen name="index" />

        {/* Initial loading */}
        <Stack.Screen name="loading" />

        {/* Auth screens - shown first */}
        <Stack.Screen name="(auth)" />

        {/* Main tab navigator */}
        <Stack.Screen name="(main)" />

        {/* Modal screens */}
        <Stack.Screen name="(modals)" options={{ presentation: 'modal' }} />
      </Stack>
    </AuthProvider>
  );
}
