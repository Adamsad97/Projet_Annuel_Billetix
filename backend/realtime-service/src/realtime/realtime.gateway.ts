import { Inject, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ClientProxy } from '@nestjs/microservices';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { firstValueFrom, timeout } from 'rxjs';
import type { Server, Socket } from 'socket.io';
import { AdminAlertEvent, DashboardChangedEvent, TicketScannedEvent } from './realtime.payloads';

const ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN'];
const AGENT_ROLE = 'AGENT';
// Délai maximal d'une vérification d'abonnement auprès d'un autre service.
const SUBSCRIPTION_CHECK_TIMEOUT_MILLISECONDS = 5000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface AccessTokenPayload {
  sub: string;
  role: string;
  exp?: number;
}

/** Salons : user:{id} (chaque compte), admin (alertes), event:{id} (tableau de bord d'un événement). */
export const rooms = {
  user: (userId: string) => `user:${userId}`,
  event: (eventId: string) => `event:${eventId}`,
  admin: 'admin',
};

/** Connexions temps réel du site : authentifiées par le jeton d'accès, regroupées par salon. */
@WebSocketGateway()
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly expiryTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly jwt: JwtService,
    @Inject('EVENT_SERVICE') private readonly eventClient: ClientProxy,
    @Inject('TICKET_SERVICE') private readonly ticketClient: ClientProxy,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const token = typeof client.handshake.auth?.token === 'string' ? client.handshake.auth.token : null;
    let payload: AccessTokenPayload;
    try {
      if (!token) throw new Error('missing');
      payload = this.jwt.verify<AccessTokenPayload>(token);
    } catch {
      client.emit('auth:error', { code: 'INVALID_TOKEN' });
      client.disconnect(true);
      return;
    }

    client.data.userId = payload.sub;
    client.data.role = payload.role;
    await client.join(rooms.user(payload.sub));
    if (ADMIN_ROLES.includes(payload.role)) await client.join(rooms.admin);

    // Jeton expiré : on coupe, le navigateur se reconnecte avec un jeton renouvelé.
    if (payload.exp) {
      const delay = payload.exp * 1000 - Date.now();
      this.expiryTimers.set(
        client.id,
        setTimeout(() => {
          client.emit('auth:error', { code: 'TOKEN_EXPIRED' });
          client.disconnect(true);
        }, Math.max(delay, 0)),
      );
    }
  }

  handleDisconnect(client: Socket): void {
    const timer = this.expiryTimers.get(client.id);
    if (timer) clearTimeout(timer);
    this.expiryTimers.delete(client.id);
  }

  /**
   * Abonnement aux ventes et entrées d'un événement : son organisateur, les admins,
   * et les agents de contrôle affectés à cet événement (compteurs de l'appli de scan).
   */
  @SubscribeMessage('dashboard:subscribe')
  async subscribeDashboard(@ConnectedSocket() client: Socket, @MessageBody() body: { event_id?: string }): Promise<{ ok: boolean }> {
    const eventId = body?.event_id;
    if (!eventId || !UUID.test(eventId) || !client.data.userId) return { ok: false };
    if (!(await this.canFollowEvent(client.data.userId, client.data.role, eventId))) return { ok: false };
    await client.join(rooms.event(eventId));
    return { ok: true };
  }

  private async canFollowEvent(userId: string, role: string, eventId: string): Promise<boolean> {
    if (ADMIN_ROLES.includes(role)) return true;
    if (role === AGENT_ROLE) {
      const assignedEventIds = await firstValueFrom(
        this.ticketClient
          .send<string[]>('ticket.get_agent_events', { user_id: userId })
          .pipe(timeout(SUBSCRIPTION_CHECK_TIMEOUT_MILLISECONDS)),
      ).catch(() => [] as string[]);
      return assignedEventIds.includes(eventId);
    }
    const event = await firstValueFrom(
      this.eventClient
        .send<{ organizer_id?: string }>('event.get', { id: eventId })
        .pipe(timeout(SUBSCRIPTION_CHECK_TIMEOUT_MILLISECONDS)),
    ).catch(() => null);
    return !!event && event.organizer_id === userId;
  }

  @SubscribeMessage('dashboard:unsubscribe')
  async unsubscribeDashboard(@ConnectedSocket() client: Socket, @MessageBody() body: { event_id?: string }): Promise<{ ok: boolean }> {
    if (body?.event_id) await client.leave(rooms.event(body.event_id));
    return { ok: true };
  }

  ticketScanned(event: TicketScannedEvent): void {
    const { holder_id, ...ticket } = event;
    this.server.to(rooms.user(holder_id)).emit('ticket:scanned', ticket);
  }

  dashboardChanged(event: DashboardChangedEvent): void {
    this.server.to(rooms.event(event.event_id)).emit('dashboard:changed', event);
  }

  adminAlert(event: AdminAlertEvent): void {
    this.server.to(rooms.admin).emit('admin:alert', event);
    this.logger.warn(`Alerte admin ${event.type} (${event.severity})`);
  }
}
