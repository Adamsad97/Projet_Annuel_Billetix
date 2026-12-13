import { describe, expect, it } from "vitest";
import { clampPage, DEFAULT_PAGE_SIZE, normalizePageSize, offsetOf, pageCountOf, paginate } from "./paginate";

const twelveItems = Array.from({ length: 12 }, (_, index) => index + 1);

describe("paginate", () => {
  it("découpe une liste par 5", () => {
    expect(paginate(twelveItems, 1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(paginate(twelveItems, 2, 5)).toEqual([6, 7, 8, 9, 10]);
    expect(paginate(twelveItems, 3, 5)).toEqual([11, 12]);
  });

  it("ramène une page hors limites sur la dernière ou la première", () => {
    expect(paginate(twelveItems, 9, 5)).toEqual([11, 12]);
    expect(paginate(twelveItems, 0, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("renvoie une page vide pour une liste vide", () => {
    expect(paginate([], 1, 5)).toEqual([]);
  });
});

describe("pageCountOf / clampPage / offsetOf", () => {
  it("compte au moins une page", () => {
    expect(pageCountOf(0, 5)).toBe(1);
    expect(pageCountOf(12, 5)).toBe(3);
    expect(pageCountOf(10, 5)).toBe(2);
  });

  it("ramène la page courante quand la liste rétrécit (filtre)", () => {
    expect(clampPage(3, 4, 5)).toBe(1);
  });

  it("calcule le décalage envoyé à l'API", () => {
    expect(offsetOf(1, 5)).toBe(0);
    expect(offsetOf(3, 5)).toBe(10);
  });
});

describe("normalizePageSize", () => {
  it("garde un entier positif", () => {
    expect(normalizePageSize(5)).toBe(5);
    expect(normalizePageSize("8")).toBe(8);
  });

  it("revient à 5 pour une valeur absente ou invalide", () => {
    expect(normalizePageSize(undefined)).toBe(DEFAULT_PAGE_SIZE);
    expect(normalizePageSize(0)).toBe(DEFAULT_PAGE_SIZE);
    expect(normalizePageSize(2.5)).toBe(DEFAULT_PAGE_SIZE);
    expect(normalizePageSize("abc")).toBe(DEFAULT_PAGE_SIZE);
  });
});
