import { afterEach, describe, expect, it } from "vitest";
import { cartTotal, cartVat, clearCart, getCart, saveCart, type Cart } from "@/lib/checkout/cart";

const store = new Map<string, string>();

function installSessionStorage() {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      sessionStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
        removeItem: (key: string) => store.delete(key),
      },
    },
  });
}

const cart: Cart = {
  eventId: "evt-1",
  eventTitle: "Concert",
  reservationToken: "token",
  expiresAt: "2026-12-01T20:00:00.000Z",
  lines: [
    { ticketCategoryId: "cat-1", label: "Standard", unitPrice: 12, unitPriceHt: 10, quantity: 2 },
    { ticketCategoryId: "cat-2", label: "VIP", unitPrice: 30, unitPriceHt: 25, quantity: 1 },
  ],
};

describe("panier", () => {
  afterEach(() => {
    store.clear();
    Reflect.deleteProperty(globalThis, "window");
  });

  it("additionne le TTC et la TVA incluse", () => {
    expect(cartTotal(cart)).toBe(54);
    expect(cartVat(cart)).toBe(9);
  });

  it("ignore la TVA si une ligne n'a pas de prix HT", () => {
    const partial: Cart = { ...cart, lines: [{ ...cart.lines[0], unitPriceHt: undefined }] };
    expect(cartVat(partial)).toBeNull();
  });

  it("mémorise puis efface le panier de la session", () => {
    installSessionStorage();
    expect(getCart()).toBeNull();
    saveCart(cart);
    expect(getCart()?.eventTitle).toBe("Concert");
    clearCart();
    expect(getCart()).toBeNull();
  });
});
