import { useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "@/theme";

export default function ScanScreen() {
  const { title } = useLocalSearchParams<{ eventId: string; title?: string }>();

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{title || "Événement"}</Text>
      <Text style={styles.lead}>
        Le scan caméra n'est pas encore branché. La suite ouvrira l'appareil photo, lira le QR code et appellera le
        contrôle déjà utilisé par le site.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: 24, justifyContent: "center" },
  title: { color: colors.text, fontSize: 28, fontWeight: "800", marginBottom: 12 },
  lead: { color: colors.muted, fontSize: 16, lineHeight: 24 },
});
