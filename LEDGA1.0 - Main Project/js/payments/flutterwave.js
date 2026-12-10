// Flutterwave hosted checkout (TEST mode). Frontend only launches checkout and reports what the browser saw.
// The amount shown here is NOT trusted: the backend must set the approved amount/currency, create the tx_ref, and verify the
// transaction directly with Flutterwave (and the webhook signature) before any subscription is activated.
import { FLW } from "../config.js";
const load = () => new Promise((resolve, reject) => {
  if (window.FlutterwaveCheckout) return resolve();
  const s = document.createElement("script"); s.src = FLW.SCRIPT_URL; s.onload = resolve; s.onerror = () => reject(new Error("Flutterwave checkout could not be loaded. Your request stays pending.")); document.head.appendChild(s);
});
export const startCheckout = async ({ payment, plan, user, onResult }) => {
  await load(); let reported = false;
  window.FlutterwaveCheckout({
    public_key: FLW.PUBLIC_KEY, tx_ref: payment.reference, amount: payment.amount, currency: payment.currency, payment_options: "card,banktransfer,ussd",
    customer: { email: user.email, name: user.name }, customizations: { title: "LEDGA Financial Technologies", description: `${plan.name} subscription (test mode)`, logo: new URL("assets/favicon.png", location.href).href },
    callback: (r) => { reported = true; onResult(["successful", "completed"].includes(r?.status) ? "success" : "failed", { amount: r?.amount, currency: r?.currency, transactionId: r?.transaction_id }); },
    onclose: () => { if (!reported) onResult("cancelled", {}); }
  });
};
