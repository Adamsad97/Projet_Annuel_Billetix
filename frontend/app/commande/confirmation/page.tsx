import { Navbar } from "@/components/layout/navbar";
import { OrderConfirmation } from "@/components/checkout/order-confirmation";
import { getT } from "@/lib/i18n/server";

export default async function OrderConfirmationPage({
  searchParams,
}: {
  searchParams: Promise<{ order_id?: string }>;
}) {
  const t = await getT();
  const { order_id } = await searchParams;

  return (
    <div className="flex flex-1 flex-col bg-page">
      <Navbar active="/evenements" />

      {!order_id ? (
        <main
          id="contenu"
          tabIndex={-1}
          className="flex flex-1 items-center justify-center px-6 py-10 text-center text-sm text-ink-5"
        >
          {t("Aucune commande à afficher.")}
        </main>
      ) : (
        <OrderConfirmation orderId={order_id} />
      )}
    </div>
  );
}
