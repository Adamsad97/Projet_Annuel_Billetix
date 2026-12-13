import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { InjectRepository } from '@nestjs/typeorm';
import { firstValueFrom } from 'rxjs';
import { DataSource, Repository } from 'typeorm';
import { StripePaymentProvider } from '../providers/stripe.provider';
import { PayoutService } from '../payout/payout.service';
import { Payment, PaymentProvider, PaymentStatus } from './payment.entity';

@Injectable()
export class PaymentService {
  constructor(
    @InjectRepository(Payment) private readonly repo: Repository<Payment>,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
    private readonly stripeProvider: StripePaymentProvider,
    private readonly payoutService: PayoutService,
    @Inject('ORDER_SERVICE') private readonly orderClient: ClientProxy,
  ) {}

  async createIntent(data: {
    order_id: string;
    buyer_id: string;
    buyer_email: string;
  }): Promise<{
    payment_id: string;
    provider: PaymentProvider;
    client_secret?: string;
  }> {
    const existing = await this.repo.findOne({ where: { order_id: data.order_id } });
    if (existing && existing.status === PaymentStatus.PAID) {
      throw new RpcException({ statusCode: 409, message: 'Commande déjà payée' });
    }

    // Montant relu depuis order-service, jamais fourni par le client.
    const { order } = await firstValueFrom(
      this.orderClient.send('order.get', { id: data.order_id }),
    ) as {
      order: {
        buyer_id: string;
        status: string;
        total_amount_ttc: number;
        payment_method: string;
        payment_deadline?: string | Date | null;
      };
    };

    if (order.buyer_id !== data.buyer_id) {
      throw new RpcException({ statusCode: 403, message: 'Non autorisé' });
    }

    // Commande annulée (délai de paiement dépassé) : son stock a été remis en
    // vente, un nouveau paiement risquerait d'émettre des billets sans place.
    if (order.status !== 'PENDING_PAYMENT') {
      throw new RpcException({
        statusCode: 409,
        message: "Cette commande n'est plus en attente de paiement — veuillez recommencer votre achat.",
      });
    }
    // Échéance dépassée mais pas encore annulée par le nettoyage : les places vont être remises en vente.
    if (order.payment_deadline && new Date(order.payment_deadline).getTime() <= Date.now()) {
      throw new RpcException({
        statusCode: 409,
        message: 'Le délai de paiement de cette commande est dépassé — veuillez recommencer votre achat.',
      });
    }

    // Défense en profondeur : une commande gratuite ne passe jamais par Stripe (CDC §4.1).
    if (Number(order.total_amount_ttc) === 0) {
      throw new RpcException({
        statusCode: 400,
        message: 'Commande gratuite : aucun paiement requis',
      });
    }

    const amount_ttc = Number(order.total_amount_ttc);
    const amount_cents = Math.round(amount_ttc * 100);
    if (order.payment_method !== 'STRIPE') {
      throw new RpcException({ statusCode: 400, message: `Moyen de paiement non supporté : ${order.payment_method}` });
    }
    const currency = 'eur';

    const frontendUrl = this.config.get<string>('FRONTEND_URL', 'http://localhost:3000');
    const result = await this.stripeProvider.createPayment({
      amountCents: amount_cents,
      currency,
      orderId: data.order_id,
      buyerEmail: data.buyer_email,
      returnUrl: `${frontendUrl}/orders/${data.order_id}/payment-return`,
      cancelUrl: `${frontendUrl}/orders/${data.order_id}/payment-cancel`,
    });

    const payment = existing ?? this.repo.create({ order_id: data.order_id, amount: amount_ttc });
    payment.amount = amount_ttc;
    payment.currency = currency;
    payment.provider = PaymentProvider.STRIPE;
    payment.provider_payment_id = result.providerPaymentId;
    payment.provider_client_secret = result.clientSecret ?? null;
    await this.repo.save(payment);

    return {
      payment_id: payment.id,
      provider: PaymentProvider.STRIPE,
      client_secret: result.clientSecret,
    };
  }

  /** Passage atomique à PAID : un webhook redélivré ne génère jamais deux fois billets et reversement. */
  private async markPaidIdempotent(payment: Payment): Promise<boolean> {
    const result = await this.repo
      .createQueryBuilder()
      .update(Payment)
      .set({ status: PaymentStatus.PAID })
      .where('id = :id', { id: payment.id })
      .andWhere('status != :paid', { paid: PaymentStatus.PAID })
      .execute();

    const wasAlreadyPaid = result.affected === 0;
    if (!wasAlreadyPaid) {
      payment.status = PaymentStatus.PAID;
    }
    return wasAlreadyPaid;
  }

  async confirmFromWebhook(paymentIntentId: string): Promise<Payment & { _wasAlreadyPaid: boolean }> {
    const payment = await this.repo.findOne({ where: { provider_payment_id: paymentIntentId } });
    if (!payment) {
      throw new RpcException({ statusCode: 404, message: 'Paiement introuvable' });
    }

    const wasAlreadyPaid = await this.markPaidIdempotent(payment);
    return Object.assign(payment, { _wasAlreadyPaid: wasAlreadyPaid });
  }

  /** payment_intent.payment_failed : ne fait jamais régresser un paiement déjà confirmé. */
  async markFailed(paymentIntentId: string, reason: string): Promise<Payment | null> {
    const payment = await this.repo.findOne({ where: { provider_payment_id: paymentIntentId } });
    if (!payment || payment.status === PaymentStatus.PAID) {
      return null;
    }
    payment.status = PaymentStatus.FAILED;
    payment.failure_reason = reason;
    return this.repo.save(payment);
  }

  findByProviderPaymentId(paymentIntentId: string): Promise<Payment | null> {
    return this.repo.findOne({ where: { provider_payment_id: paymentIntentId } });
  }

  /** Contestation perdue : enregistrée comme remboursement sans appel à Stripe, reversement ajusté. */
  async recordChargeback(orderId: string, amount: number): Promise<Payment> {
    return this.dataSource.transaction(async (manager) => {
      const payment = await manager
        .createQueryBuilder(Payment, 'payment')
        .setLock('pessimistic_write')
        .where('payment.order_id = :orderId', { orderId })
        .getOne();
      if (!payment) throw new RpcException({ statusCode: 404, message: 'Paiement introuvable' });
      const already = Number(payment.refunded_amount ?? 0);
      const retained = Number(payment.retained_amount ?? 0);
      const taken = parseFloat(Math.min(amount, Number(payment.amount) - already - retained).toFixed(2));
      if (taken <= 0) return payment;
      payment.refunded_amount = parseFloat((already + taken).toFixed(2));
      payment.refunded_at = new Date();
      payment.status = this.statusAfterRefund(payment);
      const saved = await manager.save(payment);
      await this.payoutService.recalculateForRefund(orderId, taken, Number(payment.amount)).catch(() => undefined);
      return saved;
    });
  }

  /** Remboursé en totalité dès que plus rien n'est remboursable (part retenue comprise). */
  private statusAfterRefund(payment: Payment): PaymentStatus {
    const settled = Number(payment.refunded_amount ?? 0) + Number(payment.retained_amount ?? 0);
    return settled >= Number(payment.amount) - 0.01 ? PaymentStatus.REFUNDED : PaymentStatus.PARTIALLY_REFUNDED;
  }

  async getByOrder(orderId: string): Promise<Payment> {
    const payment = await this.repo.findOne({ where: { order_id: orderId } });
    if (!payment) throw new RpcException({ statusCode: 404, message: 'Paiement introuvable' });
    return payment;
  }

  /** Dernier paiement Stripe d'une commande (une reprise de paiement en crée un nouveau). */
  async findLatestStripeByOrder(orderId: string): Promise<Payment | null> {
    return this.repo.findOne({
      where: { order_id: orderId, provider: PaymentProvider.STRIPE },
      order: { created_at: 'DESC' },
    });
  }

  async refund(orderId: string, amount_cents?: number, retained_cents = 0): Promise<Payment> {
    // Verrou pessimiste : deux remboursements simultanés ne dépassent jamais le montant payé.
    return this.dataSource.transaction(async (manager) => {
      const payment = await manager
        .createQueryBuilder(Payment, 'payment')
        .setLock('pessimistic_write')
        .where('payment.order_id = :orderId', { orderId })
        .getOne();

      if (!payment) {
        throw new RpcException({ statusCode: 404, message: 'Paiement introuvable' });
      }

      if (
        payment.status !== PaymentStatus.PAID &&
        payment.status !== PaymentStatus.PARTIALLY_REFUNDED
      ) {
        throw new RpcException({
          statusCode: 400,
          message: 'Le paiement n\'est pas remboursable dans son état actuel',
        });
      }

      const alreadyRefunded = Number(payment.refunded_amount ?? 0);
      const alreadyRetained = Number(payment.retained_amount ?? 0);
      const remaining = parseFloat((Number(payment.amount) - alreadyRefunded - alreadyRetained).toFixed(2));
      const retainedAmount = retained_cents / 100;
      const requestedAmount =
        amount_cents !== undefined ? amount_cents / 100 : parseFloat((remaining - retainedAmount).toFixed(2));

      // Montant nul accepté seulement si la plateforme retient tout (revente remboursée à 0 %).
      const nothingToSettle = requestedAmount <= 0 && retainedAmount <= 0;
      if (requestedAmount < 0 || nothingToSettle || requestedAmount + retainedAmount > remaining + 0.01) {
        throw new RpcException({
          statusCode: 400,
          message: `Montant de remboursement invalide (solde restant : ${remaining} €)`,
        });
      }

      if (requestedAmount > 0) {
        await this.stripeProvider.refund(payment.provider_payment_id, Math.round(requestedAmount * 100));
        payment.refunded_amount = parseFloat((alreadyRefunded + requestedAmount).toFixed(2));
        payment.refunded_at = new Date();
      }
      payment.retained_amount = parseFloat((alreadyRetained + retainedAmount).toFixed(2));
      payment.status = this.statusAfterRefund(payment);

      const saved = await manager.save(payment);

      // Le reversement perd aussi la part retenue : elle revient à la plateforme, pas à l'organisateur.
      await this.payoutService
        .recalculateForRefund(orderId, requestedAmount + retainedAmount, Number(payment.amount))
        .catch(() => undefined);

      return saved;
    });
  }
}
