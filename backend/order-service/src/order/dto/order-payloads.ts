import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsDateString, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

/** Messages internes d'order-service, chaque identifiant vérifié ici. */
export class IdPayload {
  @IsUUID() id: string;
}

/** Nouvelles dates d'un événement reporté, recopiées sur ses billets/commandes. */
export class EventDatesPayload {
  @IsUUID() event_id: string;
  @IsDateString() event_start_at: string;
  @IsDateString() event_end_at: string;
}

export class BuyerPayload {
  @IsUUID() buyer_id: string;
}

export class EventIdPayload {
  @IsUUID() event_id: string;
}

export class ReleaseReservationPayload {
  @IsString() @MaxLength(200) reservation_token: string;
}

export class SalesTrendPayload {
  @IsDateString() from: string;
  @IsDateString() to: string;
  /** Limite la tendance à ces événements (espace organisateur) ; absent = toute la plateforme (admin). */
  @IsOptional() @IsArray() @IsString({ each: true }) event_ids?: string[];
}

export class RecentRefundsPayload {
  @Type(() => Number) @IsInt() @Min(1) @Max(24 * 365) hours: number;
}

export class ConfirmPaymentPayload extends IdPayload {
  // Vide pour une commande gratuite (aucun paiement Stripe).
  @IsString() @MaxLength(200) payment_intent_id: string;
  @Type(() => Number) @IsNumber() @Min(0) fees: number;
}

export class LatePaymentRefundPayload extends IdPayload {
  @IsString() @MaxLength(200) payment_intent_id: string;
}

export class CancelOrderPayload extends IdPayload {
  @IsUUID() buyer_id: string;
  @IsOptional() @IsBoolean() is_admin?: boolean;
  @IsOptional() @IsString() @MaxLength(2000) reason?: string;
}

export class MarkRefundedPayload extends IdPayload {
  // false pour une revente : les places ne reviennent pas dans le stock.
  @IsOptional() @IsBoolean() restore_stock?: boolean;
}

export class PartialRefundPayload extends IdPayload {
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amount_ttc: number;
}

export class IssueCreditNotePayload {
  @IsUUID() order_id: string;
  /** Absent : solde non encore couvert par un avoir (remboursement total). */
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0.01) amount_ttc?: number;
  @IsString() @MaxLength(500) reason: string;
}

export class OrderCreditNotesPayload {
  @IsUUID() order_id: string;
}

export class SetInvoiceUrlPayload extends IdPayload {
  @IsString() @MaxLength(1000) url: string;
}
