import { describe, expect, it } from "vitest";
import type { PricingPolicy } from "@/lib/api/events";
import { commissionPercentFor, computePriceBreakdown } from "@/lib/pricing/price-breakdown";

const policy: PricingPolicy = {
  tva_rate: 0.2,
  commission_standard_percent: 10,
  commission_large_event_percent: 8,
  large_event_threshold: 1000,
  stripe_fee_percent: 1.5,
  stripe_fee_fixed_eur: 0.25,
  free_ticket_fee_eur: 0.5,
};

describe("détail de prix", () => {
  it("baisse la commission au-dessus du seuil de jauge", () => {
    expect(commissionPercentFor(policy, 1000)).toBe(10);
    expect(commissionPercentFor(policy, 1001)).toBe(8);
  });

  it("détaille HT, TVA, commission et net pour un billet payant", () => {
    const price = computePriceBreakdown(10, policy, 10);
    expect(price.priceHt).toBe(10);
    expect(price.priceTtc).toBe(12);
    expect(price.vat).toBe(2);
    expect(price.commission).toBe(1);
    expect(price.paymentFees).toBe(0.43);
    expect(price.freeTicketFee).toBe(0);
    expect(price.organizerNet).toBe(8.57);
  });

  it("facture le frais fixe d'un billet gratuit, sans frais Stripe", () => {
    const price = computePriceBreakdown(0, policy, 10);
    expect(price.priceTtc).toBe(0);
    expect(price.paymentFees).toBe(0);
    expect(price.freeTicketFee).toBe(0.5);
    expect(price.organizerNet).toBe(-0.5);
  });
});
