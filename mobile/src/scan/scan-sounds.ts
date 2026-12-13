import AsyncStorage from "@react-native-async-storage/async-storage";
import { setAudioModeAsync, useAudioPlayer, type AudioPlayer } from "expo-audio";
import { useCallback, useEffect, useState } from "react";
import type { Tone } from "@/scan/verdicts";

// Bip après chaque scan, un son par résultat, pour que l'agent n'ait pas à regarder l'écran.
// Le choix (activé ou coupé) est propre à l'appareil et conservé entre deux sessions.

const SOUND_ENABLED_STORAGE_KEY = "billetix_scan_sound_enabled";

const SOUND_SOURCES: Record<Tone, number> = {
  success: require("../../assets/sounds/scan-success.wav"),
  warning: require("../../assets/sounds/scan-warning.wav"),
  danger: require("../../assets/sounds/scan-error.wav"),
};

// Méthode de la documentation Expo : on revient au début puis on joue tout de suite,
// sans attendre la fin du seekTo (sa promesse peut ne jamais aboutir selon l'appareil).
function replay(player: AudioPlayer) {
  try {
    void player.seekTo(0).catch(() => undefined);
    player.play();
  } catch {
    // Un son qui ne part pas ne doit jamais bloquer le contrôle des billets.
  }
}

export function useScanSounds() {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const successPlayer = useAudioPlayer(SOUND_SOURCES.success);
  const warningPlayer = useAudioPlayer(SOUND_SOURCES.warning);
  const errorPlayer = useAudioPlayer(SOUND_SOURCES.danger);

  useEffect(() => {
    // L'agent a choisi le son dans l'appli : on le joue même si le téléphone est en mode silencieux.
    // Haut-parleur forcé : la caméra ne doit pas renvoyer le son vers l'écouteur du téléphone.
    void setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: "mixWithOthers",
      shouldRouteThroughEarpiece: false,
    }).catch(() => undefined);
    void AsyncStorage.getItem(SOUND_ENABLED_STORAGE_KEY)
      .then((stored) => {
        if (stored !== null) setSoundEnabled(stored === "true");
      })
      .catch(() => undefined);
  }, []);

  // Bip d'essai à l'activation : l'agent vérifie le volume sans avoir à scanner un billet.
  const changeSoundEnabled = useCallback(
    (enabled: boolean) => {
      setSoundEnabled(enabled);
      void AsyncStorage.setItem(SOUND_ENABLED_STORAGE_KEY, String(enabled)).catch(() => undefined);
      if (enabled) replay(successPlayer);
    },
    [successPlayer],
  );

  const playScanSound = useCallback(
    (tone: Tone) => {
      if (!soundEnabled) return;
      if (tone === "success") replay(successPlayer);
      else if (tone === "warning") replay(warningPlayer);
      else replay(errorPlayer);
    },
    [soundEnabled, successPlayer, warningPlayer, errorPlayer],
  );

  return { soundEnabled, changeSoundEnabled, playScanSound };
}
