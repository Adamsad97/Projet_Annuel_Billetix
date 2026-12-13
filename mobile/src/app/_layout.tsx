import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { SessionProvider, useSession } from "@/session";
import { colors } from "@/theme";

// L'écran de chargement (logo BilleTix) reste affiché jusqu'à la lecture de la session :
// l'agent passe directement du logo à l'écran utile, sans écran vide entre les deux.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ duration: 400, fade: true });

function HideSplashWhenSessionReady() {
  const { ready } = useSession();
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);
  return null;
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <HideSplashWhenSessionReady />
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
