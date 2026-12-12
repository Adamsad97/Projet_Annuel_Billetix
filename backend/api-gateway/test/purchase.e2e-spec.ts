import jsQR from "jsqr";
import { PNG } from "pngjs";
import { api, del, get, post } from "./support/api";
import {
  Account,
  PASSWORD,
  RUN_ID,
  adminCredentials,
  createVerifiedAccount,
  login,
  minutesFromNow,
  pngImage,
} from "./support/fixtures";
import { waitForMessage } from "./support/mailpit";

const STRIPE_SECRET_KEY = process.env.E2E_STRIPE_SECRET_KEY ?? process.env.STRIPE_SECRET_KEY;
const FRONTEND_URL = process.env.FRONTEND_URL ?? "http://localhost:3000";
const admin = adminCredentials();
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Réessaie jusqu'à ce que la condition soit remplie : la suite d'un paiement passe par des files de messages. */
async function eventually<T>(read: () => Promise<T>, done: (value: T) => boolean, timeoutMs = 45_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let value = await read();
  while (!done(value) && Date.now() < deadline) {
    await sleep(1000);
    value = await read();
  }
  return value;
}

function decodeQr(dataUrl: string): string {
  const png = PNG.sync.read(Buffer.from(dataUrl.split(",")[1], "base64"));
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  if (!decoded) throw new Error("QR illisible");
  return decoded.data;
}

/** Stripe en mode test : confirme le paiement comme le ferait le formulaire de carte du site. */
async function confirmStripePayment(clientSecret: string): Promise<string> {
  const intentId = clientSecret.split("_secret")[0];
  const response = await fetch(`https://api.stripe.com/v1/payment_intents/${intentId}/confirm`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${STRIPE_SECRET_KEY}:`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ payment_method: "pm_card_visa", return_url: `${FRONTEND_URL}/commande/confirmation` }),
  });
  return ((await response.json()) as { status: string }).status;
}

describe("Parcours organisateur → achat → contrôle d'entrée (fonctionnel)", () => {
  let organizer: Account;
  let buyer: Account;
  let eventId: string;
  let categoryId: string;
  let priceTtc: number;

  beforeAll(async () => {
    organizer = await createVerifiedAccount("orga", "ORGANIZER");
    buyer = await createVerifiedAccount("acheteur");
  });

  afterAll(async () => {
    // L'acheteur exerce son droit à l'effacement ; l'organisateur garde un événement publié, donc son compte reste.
    if (buyer) await del("/users/me", { password: PASSWORD }, buyer.token);
  });

  it("cloisonne les rôles : un acheteur ne crée pas d'événement, un organisateur n'accède pas à l'administration", async () => {
    expect((await post("/events", { title: "Interdit" }, buyer.token)).status).toBe(403);
    expect((await get("/admin/kyc/pending-count", organizer.token)).status).toBe(403);
  });

  it("refuse une affiche qui n'est pas une image", async () => {
    const form = new FormData();
    form.append("file", new Blob([Buffer.from("pas une image")], { type: "image/png" }), "faux.png");
    expect((await api("POST", "/upload/poster", { form, token: organizer.token })).status).toBe(400);
  });

  it("l'organisateur crée un événement avec son affiche et une catégorie de billets, puis le soumet", async () => {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(pngImage())], { type: "image/png" }), "affiche.png");
    const poster = await api("POST", "/upload/poster", { form, token: organizer.token });
    expect({ status: poster.status, body: poster.body }).toMatchObject({ status: 201 });

    // Début proche : les entrées sont ouvertes (scan_opens_before_minutes) et le scan peut être testé.
    const start = minutesFromNow(30);
    const created = await post(
      "/events",
      {
        title: `E2E ${RUN_ID} Concert`,
        description: "Événement créé par les tests fonctionnels automatisés.",
        category: "CONCERT",
        start_date: start,
        end_date: minutesFromNow(210),
        venue_name: "Salle E2E",
        venue_address_line1: "1 rue des Tests",
        venue_city: "Paris",
        venue_postal_code: "75001",
        venue_country: "France",
        poster_url: poster.body.url,
        total_capacity: 100,
        sales_start_date: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        sales_end_date: start,
        refund_policy: "NON_REFUNDABLE",
      },
      organizer.token,
    );
    expect({ status: created.status, body: created.body }).toMatchObject({ status: 201 });
    expect(created.body.status).toBe("DRAFT");
    eventId = created.body.id;

    const category = await post(
      `/events/${eventId}/categories`,
      { name: "Standard", price_ht: 20, quota: 50, max_per_order: 5, visibility: "PUBLIC" },
      organizer.token,
    );
    expect({ status: category.status, body: category.body }).toMatchObject({ status: 201 });
    categoryId = category.body.id;
    priceTtc = Number(category.body.price_ttc);
    expect(priceTtc).toBeCloseTo(24, 2);

    const submitted = await post(`/events/${eventId}/submit`, {}, organizer.token);
    expect({ status: submitted.status, body: submitted.body }).toMatchObject({ status: 200 });
    expect(submitted.body.status).toBe("PENDING_VALIDATION");
  });

  it("un acheteur ne peut pas réserver tant que l'événement n'est pas publié", async () => {
    const reserve = await post(
      "/orders/reserve",
      { event_id: eventId, items: [{ ticket_category_id: categoryId, quantity: 1 }] },
      buyer.token,
    );
    expect(reserve.status).toBeGreaterThanOrEqual(400);
  });

  const withAdmin = admin ? describe : describe.skip;
  withAdmin("après validation par un administrateur", () => {
    beforeAll(async () => {
      const adminAccount = await login(admin!.email, admin!.password);
      const approved = await post(`/admin/events/${eventId}/approve`, {}, adminAccount.token);
      if (approved.status !== 200)
        throw new Error(`Validation admin : ${approved.status} ${JSON.stringify(approved.body)}`);
    });

    it("l'événement publié apparaît dans le catalogue public", async () => {
      const event = await get(`/events/${eventId}`);
      expect(event.status).toBe(200);
      expect(event.body.status).toBe("PUBLISHED");
    });

    it("la commande reprend exactement les billets réservés et l'événement de la réservation", async () => {
      const reserved = [{ ticket_category_id: categoryId, quantity: 1 }];
      const reserve = await post("/orders/reserve", { event_id: eventId, items: reserved }, buyer.token);
      expect({ status: reserve.status, body: reserve.body }).toMatchObject({ status: 201 });
      const token = reserve.body.reservation_token;
      const order = (overrides: Record<string, unknown>) =>
        post(
          "/orders",
          {
            event_id: eventId,
            reservation_token: token,
            items: reserved,
            billing_first_name: "Test",
            billing_last_name: "Acheteur",
            billing_email: buyer.email,
            billing_address_line1: "1 rue des Tests",
            billing_city: "Paris",
            billing_postal_code: "75001",
            billing_country: "France",
            payment_method: "STRIPE",
            ...overrides,
          },
          buyer.token,
        );

      // 1 billet réservé, 5 commandés : refusé (le stock n'en a décompté qu'un).
      expect((await order({ items: [{ ticket_category_id: categoryId, quantity: 5 }] })).status).toBe(400);

      // Autre événement : son organisateur recevrait le reversement de cette vente.
      const other = await post(
        "/events",
        {
          title: `E2E ${RUN_ID} Autre`,
          description: "Événement leurre des tests fonctionnels automatisés.",
          category: "CONCERT",
          start_date: minutesFromNow(60 * 24),
          end_date: minutesFromNow(60 * 26),
          venue_name: "Salle E2E",
          venue_address_line1: "1 rue des Tests",
          venue_city: "Paris",
          venue_postal_code: "75001",
          venue_country: "France",
          poster_url: (await get(`/events/${eventId}`)).body.poster_url,
          total_capacity: 10,
          sales_start_date: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
          sales_end_date: minutesFromNow(60 * 24),
          refund_policy: "NON_REFUNDABLE",
        },
        organizer.token,
      );
      expect({ status: other.status, body: other.body }).toMatchObject({ status: 201 });
      expect((await order({ event_id: other.body.id })).status).toBe(400);

      // Le jeton reste valable après ces refus : on libère le stock.
      expect((await del(`/orders/reserve/${token}`, undefined, buyer.token)).status).toBe(200);
    });

    const withStripe = STRIPE_SECRET_KEY?.startsWith("sk_test_") ? describe : describe.skip;
    withStripe("achat payé par carte (Stripe, mode test)", () => {
      let orderId: string;
      let ticketIds: string[];
      let secondBuyer: Account | undefined;
      let sellerRefundPercent: number;

      afterAll(async () => {
        if (secondBuyer) await del("/users/me", { password: PASSWORD }, secondBuyer.token);
      });

      it("réserve, commande et paie deux billets ; la commande est confirmée et les billets émis", async () => {
        const items = [{ ticket_category_id: categoryId, quantity: 2 }];
        const reserve = await post("/orders/reserve", { event_id: eventId, items }, buyer.token);
        expect({ status: reserve.status, body: reserve.body }).toMatchObject({ status: 201 });

        const order = await post(
          "/orders",
          {
            event_id: eventId,
            reservation_token: reserve.body.reservation_token,
            items,
            billing_first_name: "Test",
            billing_last_name: "Acheteur",
            billing_email: buyer.email,
            billing_address_line1: "1 rue des Tests",
            billing_city: "Paris",
            billing_postal_code: "75001",
            billing_country: "France",
            payment_method: "STRIPE",
          },
          buyer.token,
        );
        expect({ status: order.status, body: order.body }).toMatchObject({ status: 201 });
        orderId = order.body.order.id;
        expect(order.body.order.status).toBe("PENDING_PAYMENT");
        expect(Number(order.body.order.total_amount_ttc)).toBeCloseTo(2 * priceTtc, 2);

        const intent = await post("/payments/intent", { order_id: orderId }, buyer.token);
        expect({ status: intent.status, body: intent.body }).toMatchObject({ status: 201 });
        expect(await confirmStripePayment(intent.body.client_secret)).toBe("succeeded");
        await post(`/payments/orders/${orderId}/sync`, {}, buyer.token);

        const paid = await eventually(
          () => get(`/orders/${orderId}`, buyer.token),
          (r) => r.body?.order?.status === "CONFIRMED",
        );
        expect(paid.body.order.status).toBe("CONFIRMED");

        const tickets = await eventually(
          () => get(`/tickets/order/${orderId}`, buyer.token),
          (r) => Array.isArray(r.body) && r.body.length === 2,
        );
        expect(tickets.body).toHaveLength(2);
        ticketIds = tickets.body.map((ticket: { id: string }) => ticket.id);
      });

      it("la commande d'un acheteur n'est pas lisible par un autre utilisateur", async () => {
        expect([403, 404]).toContain((await get(`/orders/${orderId}`, organizer.token)).status);
        expect([403, 404]).toContain((await get(`/tickets/${ticketIds[0]}`, organizer.token)).status);
      });

      it("met la facture PDF à disposition de l'acheteur", async () => {
        const invoice = await eventually(
          () => api("GET", `/orders/${orderId}/invoice`, { token: buyer.token }),
          (r) => r.status === 200,
        );
        expect(invoice.status).toBe(200);
      });

      it("à l'entrée, le QR affiché est accepté une fois puis refusé", async () => {
        const qr = await get(`/tickets/${ticketIds[0]}/qr`, buyer.token);
        expect(qr.status).toBe(200);
        const qrToken = decodeQr(qr.body.qr_code_url);

        const first = await post("/tickets/scan", { event_id: eventId, qr_token: qrToken }, organizer.token);
        expect(first.status).toBe(200);
        expect(first.body.result).toBe("SUCCESS");

        const second = await post("/tickets/scan", { event_id: eventId, qr_token: qrToken }, organizer.token);
        expect(second.body.result).toBe("ALREADY_USED");

        const stats = await get(`/tickets/event/${eventId}/entry-stats`, organizer.token);
        expect(stats.body).toEqual({ admitted: 1, expected: 2 });
      });

      it("l'export RGPD contient la commande et les billets de l'acheteur, l'événement de l'organisateur", async () => {
        const buyerExport = await get("/users/me/export", buyer.token);
        expect(buyerExport.status).toBe(200);
        expect(buyerExport.body.buyer.orders.map((order: { id: string }) => order.id)).toContain(orderId);
        expect(buyerExport.body.buyer.tickets.map((ticket: { id: string }) => ticket.id)).toEqual(
          expect.arrayContaining(ticketIds),
        );

        const organizerExport = await get("/users/me/export", organizer.token);
        expect(organizerExport.status).toBe(200);
        expect(organizerExport.body.organizer.events.map((event: { id: string }) => event.id)).toContain(eventId);
      });

      it("un acheteur ne peut pas scanner les billets d'un événement", async () => {
        const qr = await get(`/tickets/${ticketIds[1]}/qr`, buyer.token);
        const scan = await post(
          "/tickets/scan",
          { event_id: eventId, qr_token: decodeQr(qr.body.qr_code_url) },
          buyer.token,
        );
        expect(scan.status).toBe(403);
      });

      it("revente : le vendeur n'est remboursé que de la part réglée par l'admin, le billet change de main", async () => {
        const settings = await get("/platform/settings");
        sellerRefundPercent = Number(settings.body.resale_seller_refund_percent);
        expect(sellerRefundPercent).toBeGreaterThanOrEqual(0);
        expect(sellerRefundPercent).toBeLessThanOrEqual(100);

        // Un prix choisi par le vendeur est ignoré : le nouvel acheteur paie toujours le prix initial.
        const listed = await post(`/tickets/${ticketIds[1]}/request-resale`, { resale_price: 1 }, buyer.token);
        expect({ status: listed.status, body: listed.body }).toMatchObject({ status: 201 });
        expect(Number(listed.body.resale_price)).toBeCloseTo(priceTtc, 2);
        const sellerRefund = Math.floor((Math.round(priceTtc * 100) * sellerRefundPercent) / 100) / 100;
        const listedMail = await waitForMessage(buyer.email, "Votre billet est en vente");
        expect(listedMail).toContain(`${sellerRefund.toFixed(2)} €`);

        secondBuyer = await createVerifiedAccount("acheteur-revente");
        const purchase = await post(
          `/tickets/resale/${listed.body.id}/purchase`,
          {
            billing_first_name: "Second",
            billing_last_name: "Acheteur",
            billing_email: secondBuyer.email,
            billing_address_line1: "2 rue des Tests",
            billing_city: "Paris",
            billing_postal_code: "75002",
            billing_country: "France",
            payment_method: "STRIPE",
          },
          secondBuyer.token,
        );
        expect({ status: purchase.status, body: purchase.body }).toMatchObject({ status: 201 });
        expect(await confirmStripePayment(purchase.body.client_secret)).toBe("succeeded");
        await post(`/payments/orders/${purchase.body.order_id}/sync`, {}, secondBuyer.token);

        const completed = await eventually(
          () => post(`/tickets/resale/${listed.body.id}/complete`, { order_id: purchase.body.order_id }, secondBuyer.token),
          (r) => r.body?.success === true,
        );
        expect(completed.body.success).toBe(true);

        // Le billet appartient au second acheteur ; le premier ne le voit plus.
        expect((await get(`/tickets/${ticketIds[1]}`, secondBuyer.token)).status).toBe(200);
        expect([403, 404]).toContain((await get(`/tickets/${ticketIds[1]}`, buyer.token)).status);

        const soldMail = await waitForMessage(buyer.email, "Votre billet est vendu");
        expect(soldMail).toContain(`${sellerRefund.toFixed(2)} €`);
      });

      it("l'admin rembourse la commande : billets annulés, commande remboursée, acheteur prévenu par email", async () => {
        const adminAccount = await login(admin!.email, admin!.password);
        const refund = await post(
          `/admin/orders/${orderId}/force-refund`,
          { reason: "Test fonctionnel du remboursement" },
          adminAccount.token,
        );
        expect({ status: refund.status, body: refund.body }).toMatchObject({ status: 200, body: { status: "REFUNDED" } });
        // Seul le billet non revendu est rendu : la part retenue sur la revente ne revient jamais au vendeur.
        expect(refund.body.amount).toBeCloseTo(priceTtc, 2);

        const refunded = await eventually(
          () => get(`/orders/${orderId}`, buyer.token),
          (r) => r.body?.order?.status === "REFUNDED",
        );
        expect(refunded.body.order.status).toBe("REFUNDED");

        // Le billet scanné à l'entrée reste USED ; le billet revendu, désormais au second acheteur, reste valable.
        const tickets = await get(`/tickets/order/${orderId}`, buyer.token);
        const statusOf = (id: string) => tickets.body.find((ticket: { id: string }) => ticket.id === id)?.status;
        expect(statusOf(ticketIds[0])).toBe("USED");
        expect((await get(`/tickets/${ticketIds[1]}`, secondBuyer.token)).body.status).not.toBe("REFUNDED");

        const mail = await waitForMessage(buyer.email, "Remboursement effectué");
        expect(mail).toContain(refunded.body.order.reference);
      });
    });
  });
});
