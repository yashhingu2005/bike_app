import { Stack } from "expo-router";

export default function ModalsLayout() {
  return (
    <Stack screenOptions={{ presentation: "modal" }}>
      <Stack.Screen name="navigation" />
      <Stack.Screen name="route-details" />
      <Stack.Screen name="emergency" />
    </Stack>
  );
}
