import AsyncStorage from "@react-native-async-storage/async-storage";
import type { OfflinePack, OfflineScanEntry } from "@/api/scan";

const packKey = (eventId: string) => `billetix_scan_pack_${eventId}`;
const queueKey = (eventId: string) => `billetix_scan_queue_${eventId}`;

async function read<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export const loadPack = (eventId: string) => read<OfflinePack>(packKey(eventId));

export async function savePack(pack: OfflinePack): Promise<void> {
  await AsyncStorage.setItem(packKey(pack.event.id), JSON.stringify(pack));
}

export async function markUsedInPack(eventId: string, ticketId: string): Promise<OfflinePack | null> {
  const pack = await loadPack(eventId);
  if (!pack) return null;
  const updated = {
    ...pack,
    tickets: pack.tickets.map((ticket) => (ticket.id === ticketId ? { ...ticket, status: "USED" } : ticket)),
  };
  await savePack(updated);
  return updated;
}

export async function loadQueue(eventId: string): Promise<OfflineScanEntry[]> {
  return (await read<OfflineScanEntry[]>(queueKey(eventId))) ?? [];
}

export async function enqueue(eventId: string, entry: OfflineScanEntry): Promise<OfflineScanEntry[]> {
  const queue = [...(await loadQueue(eventId)), entry];
  await AsyncStorage.setItem(queueKey(eventId), JSON.stringify(queue));
  return queue;
}

export async function clearQueue(eventId: string): Promise<void> {
  await AsyncStorage.removeItem(queueKey(eventId));
}
