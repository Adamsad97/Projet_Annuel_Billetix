import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import * as Network from "expo-network";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError } from "@/api/client";
import {
  getEntryStats,
  getOfflinePack,
  scanTicket,
  syncOfflineScans,
  type ApiScanResponse,
  type EntryStats,
} from "@/api/scan";
import { clearQueue, enqueue, loadPack, loadQueue, markUsedInPack, savePack } from "@/scan/offline-store";
import { verifyOffline } from "@/scan/offline-verify";
import { useEventLiveUpdates, type LiveChangeReason } from "@/scan/live-updates";
import { useScanSounds } from "@/scan/scan-sounds";
import { VERDICTS, type Tone } from "@/scan/verdicts";
import { useSession } from "@/session";
import { colors } from "@/theme";

const SAME_CODE_IGNORE_MS = 4000;
const VERDICT_DISPLAY_MS = 2200;
const NOT_EXPECTED = new Set(["CANCELLED", "REFUNDED"]);
const DEVICE_INFO = `BilleTix Scan ${Platform.OS}`;

interface Verdict {
  label: string;
  hint: string;
  tone: Tone;
  offline: boolean;
  holder?: string;
}

function one(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function toneColor(tone: Tone): string {
  if (tone === "success") return colors.success;
  if (tone === "warning") return colors.warning;
  return colors.dangerBg;
}

export default function ScanScreen() {
  const params = useLocalSearchParams<{ eventId: string; title?: string }>();
  const eventId = one(params.eventId);
  const eventTitle = one(params.title) || "Événement";
  const insets = useSafeAreaInsets();
  const { token, ready } = useSession();
  const [permission, requestPermission] = useCameraPermissions();

  const [torch, setTorch] = useState(false);
  const { soundEnabled, changeSoundEnabled, playScanSound } = useScanSounds();
  const [paused, setPaused] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [stats, setStats] = useState<EntryStats | null>(null);
  const [statsLive, setStatsLive] = useState(false);
  const [pending, setPending] = useState(0);
  const [syncNote, setSyncNote] = useState<string | null>(null);
  const [packNote, setPackNote] = useState<string | null>(null);
  const [online, setOnline] = useState(true);

  const onlineRef = useRef(true);
  const busy = useRef(false);
  const syncing = useRef(false);
  const lastCode = useRef<{ text: string; at: number } | null>(null);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const manualOpenRef = useRef(false);

  useEffect(() => {
    onlineRef.current = online;
  }, [online]);

  useEffect(() => {
    manualOpenRef.current = manualOpen;
  }, [manualOpen]);

  useEffect(() => {
    if (ready && !token) router.replace("/");
  }, [ready, token]);

  const refreshStats = useCallback(async () => {
    if (!token || !eventId) return;
    try {
      setStats(await getEntryStats(token, eventId));
      setStatsLive(true);
    } catch {
      const pack = await loadPack(eventId);
      if (!pack) return;
      setStats({
        admitted: pack.tickets.filter((ticket) => ticket.status === "USED").length,
        expected: pack.tickets.filter((ticket) => !NOT_EXPECTED.has(ticket.status)).length,
      });
      setStatsLive(false);
    }
  }, [token, eventId]);

  const refreshPack = useCallback(async () => {
    if (!token || !eventId) return;
    try {
      const fresh = await getOfflinePack(token, eventId);
      await savePack(fresh);
      setPackNote(null);
    } catch (err) {
      const stored = await loadPack(eventId);
      setPackNote(
        stored
          ? "Liste locale conservée : le serveur n'a pas répondu."
          : err instanceof ApiError && err.status !== 0
            ? err.message
            : "Pas de réseau : la liste des billets n'est pas encore sur ce téléphone.",
      );
    }
  }, [token, eventId]);

  // Liste hors ligne rechargée à chaque vente : un billet acheté à l'instant reste vérifiable
  // si le réseau tombe. Plusieurs ventes rapprochées = un seul rechargement de plus.
  const packRefreshRunning = useRef(false);
  const packRefreshRequested = useRef(false);
  const refreshPackAfterSale = useCallback(async () => {
    if (packRefreshRunning.current) {
      packRefreshRequested.current = true;
      return;
    }
    packRefreshRunning.current = true;
    try {
      do {
        packRefreshRequested.current = false;
        await refreshPack();
      } while (packRefreshRequested.current);
    } finally {
      packRefreshRunning.current = false;
    }
  }, [refreshPack]);

  const handleLiveChange = useCallback(
    (reason: LiveChangeReason) => {
      void refreshStats();
      if (reason === "sale") void refreshPackAfterSale();
    },
    [refreshStats, refreshPackAfterSale],
  );
  const live = useEventLiveUpdates(eventId, token, handleLiveChange);

  const syncQueue = useCallback(async () => {
    if (!token || !eventId || syncing.current) return;
    const queue = await loadQueue(eventId);
    setPending(queue.length);
    if (queue.length === 0) return;
    syncing.current = true;
    try {
      const result = await syncOfflineScans(token, eventId, queue);
      await clearQueue(eventId);
      setPending(0);
      setSyncNote(`${result.synced} validé${result.synced > 1 ? "s" : ""}, ${result.conflicts} déjà utilisé${result.conflicts > 1 ? "s" : ""}.`);
      await refreshPack();
      await refreshStats();
    } catch {
      setSyncNote("Synchronisation en attente du réseau.");
    } finally {
      syncing.current = false;
    }
  }, [token, eventId, refreshPack, refreshStats]);

  useEffect(() => {
    if (!token || !eventId) return;
    void loadQueue(eventId).then((queue) => setPending(queue.length));
    void refreshPack();
    void refreshStats();
    void syncQueue();
  }, [token, eventId, refreshPack, refreshStats, syncQueue]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (onlineRef.current) void refreshStats();
    }, 30_000);
    return () => clearInterval(timer);
  }, [refreshStats]);

  useEffect(() => {
    void Network.getNetworkStateAsync()
      .then((state) => setOnline(state.isConnected !== false))
      .catch(() => undefined);
    const subscription = Network.addNetworkStateListener((state) => {
      const connected = state.isConnected !== false;
      setOnline(connected);
      if (connected) void syncQueue();
    });
    return () => subscription.remove();
  }, [syncQueue]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void refreshPack();
        void refreshStats();
        void syncQueue();
      }
    });
    return () => subscription.remove();
  }, [refreshPack, refreshStats, syncQueue]);

  function present(next: Verdict) {
    setVerdict(next);
    const haptic =
      next.tone === "success"
        ? Haptics.NotificationFeedbackType.Success
        : next.tone === "warning"
          ? Haptics.NotificationFeedbackType.Warning
          : Haptics.NotificationFeedbackType.Error;
    void Haptics.notificationAsync(haptic).catch(() => undefined);
    playScanSound(next.tone);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => {
      busy.current = false;
      if (!manualOpenRef.current) setPaused(false);
    }, VERDICT_DISPLAY_MS);
  }

  async function judgeOffline(text: string) {
    const pack = await loadPack(eventId);
    if (!pack) {
      present({
        label: "Pas de réseau",
        hint: "La liste des billets n'est pas encore enregistrée sur ce téléphone. Reconnectez-vous pour l'obtenir.",
        tone: "danger",
        offline: true,
      });
      return;
    }
    const now = new Date();
    const local = await verifyOffline(text, pack, now);
    if (local.result === "SUCCESS" && local.ticketId) {
      const queue = await enqueue(eventId, {
        qr_token: text,
        ticket_id: local.ticketId,
        scanned_at_offline: now.toISOString(),
        device_info: DEVICE_INFO,
      });
      setPending(queue.length);
      await markUsedInPack(eventId, local.ticketId);
      await refreshStats();
    }
    present({ ...VERDICTS[local.result], offline: true });
  }

  async function handleCode(raw: string) {
    const text = raw.trim();
    if (!text || !eventId || !token || busy.current) return;
    const now = Date.now();
    if (lastCode.current && lastCode.current.text === text && now - lastCode.current.at < SAME_CODE_IGNORE_MS) return;
    lastCode.current = { text, at: now };
    busy.current = true;
    setPaused(true);

    try {
      if (!onlineRef.current) {
        await judgeOffline(text);
        return;
      }
      try {
        const response = await scanTicket(token, eventId, text, DEVICE_INFO);
        if (response.result === "SUCCESS" || response.result === "ALREADY_USED") {
          await markUsedInPack(eventId, response.ticket_id);
        }
        if (response.result === "SUCCESS") void refreshStats();
        present(verdictFrom(response));
      } catch (err) {
        if (err instanceof ApiError && err.status !== 0) {
          present({ label: "Scan refusé", hint: err.message, tone: "danger", offline: false });
        } else {
          await judgeOffline(text);
        }
      }
    } catch {
      present({
        label: "Scan impossible",
        hint: "Le contrôle n'a pas pu aboutir. Réessayez.",
        tone: "danger",
        offline: !onlineRef.current,
      });
    }
  }

  function openManual() {
    setManualCode("");
    setManualOpen(true);
    setPaused(true);
  }

  function closeManual() {
    manualOpenRef.current = false;
    setManualOpen(false);
    if (!busy.current) setPaused(false);
  }

  if (!ready || !permission) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.centered}>
        <Text style={styles.permissionTitle}>Caméra nécessaire</Text>
        <Text style={styles.permissionLead}>Autorisez la caméra pour lire le QR code des billets.</Text>
        <Pressable onPress={() => void requestPermission()} style={styles.permissionButton}>
          <Text style={styles.permissionButtonLabel}>Autoriser la caméra</Text>
        </Pressable>
      </View>
    );
  }

  const countLabel = stats ? `${stats.admitted} / ${stats.expected}` : "—";
  const remaining = stats ? Math.max(stats.expected - stats.admitted, 0) : null;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: eventTitle }} />
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={paused ? undefined : ({ data }) => void handleCode(data)}
      />
      <View style={styles.dim} pointerEvents="none" />
      <View style={[styles.frame, verdict && { borderColor: toneColor(verdict.tone) }]} pointerEvents="none" />

      <View style={styles.top} pointerEvents="none">
        <Text style={styles.count}>{countLabel}</Text>
        <Text style={styles.countHint}>
          {statsLive ? "entrées sur le serveur" : "entrées sur ce téléphone"}
          {remaining !== null ? ` · ${remaining} restant${remaining > 1 ? "s" : ""} à entrer` : ""}
        </Text>
        <Text style={styles.statusLine}>
          {!online ? "Hors ligne" : live ? "En direct" : "En ligne"}
          {pending > 0 ? ` · ${pending} scan${pending > 1 ? "s" : ""} à envoyer` : ""}
        </Text>
        {packNote ? <Text style={styles.note}>{packNote}</Text> : null}
        {syncNote ? <Text style={styles.note}>{syncNote}</Text> : null}
      </View>

      {verdict ? (
        <View style={[styles.verdict, { backgroundColor: toneColor(verdict.tone) }]}>
          <Text style={styles.verdictLabel}>{verdict.label}</Text>
          {verdict.holder ? <Text style={styles.verdictHolder}>{verdict.holder}</Text> : null}
          <Text style={styles.verdictHint}>
            {verdict.offline ? "Vérifié hors ligne. " : ""}
            {verdict.hint}
          </Text>
        </View>
      ) : null}

      <View style={[styles.actions, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Pressable onPress={() => setTorch((current) => !current)} style={[styles.action, torch && styles.actionOn]}>
          <Text style={styles.actionLabel}>{torch ? "Lampe allumée" : "Lampe"}</Text>
        </Pressable>
        <View style={[styles.action, styles.soundAction]}>
          <Text style={styles.actionLabel}>Bip</Text>
          <Switch
            value={soundEnabled}
            onValueChange={changeSoundEnabled}
            trackColor={{ false: colors.line, true: colors.brand }}
            thumbColor="#fff"
            ios_backgroundColor={colors.line}
            accessibilityLabel="Bip sonore après chaque scan"
          />
        </View>
        <Pressable onPress={openManual} style={styles.action}>
          <Text style={styles.actionLabel}>Saisie du code</Text>
        </Pressable>
      </View>

      <Modal visible={manualOpen} animationType="slide" transparent onRequestClose={closeManual}>
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Saisir le code du billet</Text>
            <TextInput
              value={manualCode}
              onChangeText={setManualCode}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="BTX3...."
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
            <View style={styles.modalActions}>
              <Pressable onPress={closeManual} style={styles.secondary}>
                <Text style={styles.secondaryLabel}>Annuler</Text>
              </Pressable>
              <Pressable
                disabled={manualCode.trim() === ""}
                onPress={() => {
                  const value = manualCode;
                  manualOpenRef.current = false;
                  setManualOpen(false);
                  void handleCode(value);
                }}
                style={[styles.permissionButton, manualCode.trim() === "" && styles.disabled]}
              >
                <Text style={styles.permissionButtonLabel}>Contrôler</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function verdictFrom(response: ApiScanResponse): Verdict {
  const copy = VERDICTS[response.result];
  const holder = response.ticket
    ? `${response.ticket.holder_first_name} ${response.ticket.holder_last_name} — ${response.ticket.ticket_category_name}`
    : undefined;
  return { ...copy, offline: false, holder };
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background, padding: 24 },
  permissionTitle: { color: colors.text, fontSize: 24, fontWeight: "800", textAlign: "center" },
  permissionLead: { color: colors.muted, fontSize: 16, lineHeight: 22, textAlign: "center", marginTop: 8, marginBottom: 20 },
  permissionButton: { backgroundColor: colors.brand, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 14 },
  permissionButtonLabel: { color: "#fff", fontWeight: "700", fontSize: 16 },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.25)" },
  frame: {
    position: "absolute",
    top: "22%",
    alignSelf: "center",
    width: 240,
    height: 240,
    borderWidth: 3,
    borderColor: "#fff",
    borderRadius: 24,
  },
  top: { position: "absolute", top: 16, left: 16, right: 16 },
  count: { color: "#fff", fontSize: 28, fontWeight: "800" },
  countHint: { color: "rgba(255,255,255,0.8)", fontSize: 13 },
  statusLine: { color: "#fff", marginTop: 8, fontWeight: "700" },
  note: { color: "rgba(255,255,255,0.85)", marginTop: 4, fontSize: 13 },
  verdict: { position: "absolute", left: 16, right: 16, bottom: 108, borderRadius: 16, padding: 16 },
  verdictLabel: { color: "#fff", fontSize: 22, fontWeight: "800" },
  verdictHolder: { color: "#fff", marginTop: 4, fontSize: 16, fontWeight: "600" },
  verdictHint: { color: "rgba(255,255,255,0.92)", marginTop: 4, fontSize: 14, lineHeight: 20 },
  actions: { position: "absolute", left: 16, right: 16, bottom: 0, flexDirection: "row", gap: 12 },
  action: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.88)",
    borderRadius: 12,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  actionOn: { backgroundColor: colors.brand },
  soundAction: { flexDirection: "row", gap: 8 },
  actionLabel: { color: "#fff", fontWeight: "700" },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" },
  modalCard: { backgroundColor: colors.card, padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: "800", marginBottom: 12 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    color: colors.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 12, marginTop: 16 },
  secondary: { paddingHorizontal: 14, paddingVertical: 14 },
  secondaryLabel: { color: colors.muted, fontWeight: "700" },
  disabled: { opacity: 0.5 },
});
