import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { refreshAccessToken } from "@/api/client";
import { REALTIME_URL } from "@/api/config";

// Ventes et entrées de l'événement en direct (realtime-service) : les compteurs et la liste
// des billets se mettent à jour pendant que la billetterie reste ouverte, sans se reconnecter.

export type LiveChangeReason = "sale" | "scan";

interface DashboardChangedMessage {
  event_id: string;
  reason: LiveChangeReason;
}

export function useEventLiveUpdates(
  eventId: string,
  token: string | null,
  onChange: (reason: LiveChangeReason) => void,
): boolean {
  const [live, setLive] = useState(false);
  // Toujours le dernier gestionnaire, sans rouvrir la connexion à chaque rendu.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  // Jeton relu à chaque (re)connexion : le jeton renouvelé est toujours utilisé.
  const tokenRef = useRef(token);
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const connected = Boolean(token) && Boolean(eventId);

  useEffect(() => {
    if (!connected) return;
    const socket = io(REALTIME_URL, {
      auth: (callback) => callback({ token: tokenRef.current ?? "" }),
      transports: ["websocket"],
    });

    socket.on("connect", () => {
      socket.emit("dashboard:subscribe", { event_id: eventId }, (answer: { ok?: boolean } | undefined) => {
        setLive(answer?.ok === true);
        // Rattrapage de ce qui a pu changer pendant la coupure.
        if (answer?.ok) onChangeRef.current("sale");
      });
    });
    socket.on("dashboard:changed", (message: DashboardChangedMessage) => {
      if (message.event_id === eventId) onChangeRef.current(message.reason);
    });
    let tokenExpired = false;
    socket.on("auth:error", (message: { code?: string }) => {
      tokenExpired = message?.code === "TOKEN_EXPIRED";
    });
    socket.on("disconnect", async (reason) => {
      setLive(false);
      // Coupure pour jeton expiré uniquement : nouveau jeton, puis reconnexion.
      // Un jeton refusé pour une autre raison ne relance rien (pas de boucle de reconnexion).
      if (reason === "io server disconnect" && tokenExpired) {
        tokenExpired = false;
        const renewedToken = await refreshAccessToken().catch(() => null);
        if (renewedToken) {
          tokenRef.current = renewedToken;
          socket.connect();
        }
      }
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      setLive(false);
    };
  }, [connected, eventId]);

  return live;
}
