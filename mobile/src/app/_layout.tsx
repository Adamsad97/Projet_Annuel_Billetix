import { Stack } from "expo-router";
import { SessionProvider } from "@/session";
import { colors } from "@/theme";

export default function RootLayout() {
  return (
    <SessionProvider>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { color: colors.text },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="events" options={{ title: "Événements à contrôler" }} />
        <Stack.Screen name="scan/[eventId]" options={{ title: "Scan" }} />
      </Stack>
    </SessionProvider>
  );
}
