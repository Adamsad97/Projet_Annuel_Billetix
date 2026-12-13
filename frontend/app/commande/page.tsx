import { Navbar } from "@/components/layout/navbar";
import { CheckoutFlow } from "@/components/checkout/checkout-flow";

export default function CheckoutPage() {
  return (
    <div className="flex flex-1 flex-col bg-page">
      <Navbar active="/evenements" />

      <main id="contenu" tabIndex={-1} className="flex-1 px-6 py-10">
        <CheckoutFlow />
      </main>
    </div>
  );
}
