import { BadRequestException } from "@nestjs/common";
import { resendableTickets, type OrderTicket } from "./resendable-tickets";

const BUYER = "acheteur-1";
const ticket = (reference: string, status: string, buyerId = BUYER): OrderTicket => ({
  reference,
  ticket_category_name: "Standard",
  seat_info: null,
  status,
  buyer_id: buyerId,
});

describe("resendableTickets", () => {
  it("garde les billets encore utilisables et détenus par l'acheteur", () => {
    const result = resendableTickets([ticket("A", "GENERATED"), ticket("B", "SENT")], BUYER);
    expect(result.map((item) => item.reference)).toEqual(["A", "B"]);
  });

  it("écarte les billets utilisés, annulés, remboursés ou en revente", () => {
    const result = resendableTickets(
      [
        ticket("A", "USED"),
        ticket("B", "CANCELLED"),
        ticket("C", "REFUNDED"),
        ticket("D", "FOR_RESALE"),
        ticket("E", "SENT"),
      ],
      BUYER,
    );
    expect(result.map((item) => item.reference)).toEqual(["E"]);
  });

  it("écarte un billet offert ou revendu à une autre personne", () => {
    const result = resendableTickets([ticket("A", "SENT", "autre-personne"), ticket("B", "SENT")], BUYER);
    expect(result.map((item) => item.reference)).toEqual(["B"]);
  });

  it("refuse le renvoi quand plus aucun billet n'est utilisable", () => {
    expect(() => resendableTickets([ticket("A", "USED"), ticket("B", "SENT", "autre-personne")], BUYER)).toThrow(
      BadRequestException,
    );
  });
});
