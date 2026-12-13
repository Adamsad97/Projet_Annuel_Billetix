import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { ApiError } from "@/api/client";
import { getAgentEvents, type AgentEvent } from "@/api/events";
import { useSession } from "@/session";
import { colors } from "@/theme";

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function EventsScreen() {
  const { token, user, ready, signOut } = useSession();
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    setError(null);
    setLoading(true);
    try {
      setEvents(await getAgentEvents(token));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Impossible de charger les événements.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!ready) return;
    if (!token) {
      router.replace("/");
      return;
    }
    void load();
  }, [ready, token, load]);

  if (!ready || (loading && events.length === 0 && !error)) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={events}
        keyExtractor={(item) => item.id}
        contentContainerStyle={events.length === 0 ? styles.emptyContainer : styles.list}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={colors.brand} />}
        ListHeaderComponent={
          <Text style={styles.hello}>
            {user ? `${user.first_name} ${user.last_name}` : "Agent"}
          </Text>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>{error ?? "Aucun événement ne vous est assigné."}</Text>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: "/scan/[eventId]", params: { eventId: item.id, title: item.title } })}
            style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
          >
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.meta}>
              {item.venue_name} · {item.venue_city}
            </Text>
            <Text style={styles.meta}>{formatWhen(item.start_date)}</Text>
          </Pressable>
        )}
      />
      <Pressable
        onPress={() => {
          void signOut().then(() => router.replace("/"));
        }}
        style={styles.signOut}
      >
        <Text style={styles.signOutLabel}>Se déconnecter</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  list: { padding: 16, gap: 12 },
  emptyContainer: { flexGrow: 1, justifyContent: "center", padding: 24 },
  hello: { color: colors.muted, marginBottom: 12, fontSize: 14 },
  empty: { color: colors.muted, fontSize: 16, textAlign: "center" },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: colors.line },
  cardPressed: { opacity: 0.85 },
  title: { color: colors.text, fontSize: 18, fontWeight: "700" },
  meta: { color: colors.muted, marginTop: 4 },
  signOut: { padding: 16, alignItems: "center" },
  signOutLabel: { color: colors.brand, fontWeight: "700" },
});
