import { sellerRefundCentsFor } from "./seller-refund";

describe("sellerRefundCentsFor — part du prix de revente rendue au vendeur", () => {
  it("rend 75 % d'un billet revendu 40 €", () => {
    expect(sellerRefundCentsFor(4000, 75)).toBe(3000);
  });

  it("arrondit au centime inférieur : la plateforme ne perd jamais de centime", () => {
    expect(sellerRefundCentsFor(3333, 75)).toBe(2499);
  });

  it("borne le pourcentage entre 0 et 100", () => {
    expect(sellerRefundCentsFor(4000, 0)).toBe(0);
    expect(sellerRefundCentsFor(4000, 100)).toBe(4000);
    expect(sellerRefundCentsFor(4000, 150)).toBe(4000);
    expect(sellerRefundCentsFor(4000, -10)).toBe(0);
  });

  it("refuse un réglage illisible plutôt que de rembourser au hasard", () => {
    expect(() => sellerRefundCentsFor(4000, Number.NaN)).toThrow();
  });
});
