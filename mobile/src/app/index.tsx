import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { isSession, login } from "@/api/auth";
import { ApiError } from "@/api/client";
import { useSession } from "@/session";
import { colors } from "@/theme";

const LOGO = require("../../assets/logo.png");
// Proportions de assets/logo.png (largeur / hauteur).
const LOGO_ASPECT_RATIO = 652 / 200;

export default function LoginScreen() {
  const { token, ready, signIn } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (ready && token) router.replace("/events");
  }, [ready, token]);

  async function submit() {
    setError(null);
    setPending(true);
    try {
      const result = await login(email.trim(), password);
      if (!isSession(result)) {
        setError(
          "requires_2fa" in result
            ? "Ce compte demande un code à deux facteurs, pas encore géré dans l'application."
            : "Le mot de passe de ce compte a expiré. Renouvelez-le sur le site, puis réessayez.",
        );
        return;
      }
      if (result.user.role !== "AGENT") {
        setError("Cette application est réservée aux agents de contrôle.");
        return;
      }
      await signIn(result.access_token, result.refresh_token, result.user);
      router.replace("/events");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Connexion impossible.");
    } finally {
      setPending(false);
    }
  }

  if (!ready) {
    return (
      <View style={styles.centered}>
        <Image source={LOGO} style={styles.splashLogo} resizeMode="contain" accessibilityLabel="BilleTix" />
        <ActivityIndicator color={colors.brand} style={styles.splashLoader} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Image source={LOGO} style={styles.logo} resizeMode="contain" accessibilityLabel="BilleTix" />
      <Text style={styles.title}>Contrôle des entrées</Text>
      <Text style={styles.lead}>Connectez-vous avec le compte agent qui vous a été assigné.</Text>

      <Text style={styles.label}>Email</Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        style={styles.input}
        placeholder="agent@example.com"
        placeholderTextColor={colors.muted}
      />

      <Text style={styles.label}>Mot de passe</Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        style={styles.input}
        placeholder="Mot de passe"
        placeholderTextColor={colors.muted}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        onPress={submit}
        disabled={pending || email.trim() === "" || password === ""}
        style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, pending && styles.buttonDisabled]}
      >
        {pending ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonLabel}>Se connecter</Text>}
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: colors.background },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  splashLogo: { width: 260, height: 260 / LOGO_ASPECT_RATIO },
  splashLoader: { marginTop: 32 },
  logo: { width: 180, height: 180 / LOGO_ASPECT_RATIO, marginBottom: 20 },
  title: { color: colors.text, fontSize: 32, fontWeight: "800" },
  lead: { color: colors.muted, fontSize: 16, lineHeight: 22, marginTop: 8, marginBottom: 28 },
  label: { color: colors.text, fontSize: 14, fontWeight: "600", marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    color: colors.text,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 16,
  },
  error: { color: colors.danger, marginBottom: 12 },
  button: { backgroundColor: colors.brand, borderRadius: 12, minHeight: 48, alignItems: "center", justifyContent: "center" },
  buttonPressed: { opacity: 0.85 },
  buttonDisabled: { opacity: 0.6 },
  buttonLabel: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
