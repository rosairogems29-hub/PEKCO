import { PaymentMethod } from "@prisma/client";
import { HttpError } from "./http";

/**
 * Payment provider abstraction.
 * - COD (cash on delivery) works out of the box: the payment stays UNPAID until an admin marks it PAID.
 * - ONLINE is intentionally NOT implemented: no payment provider is integrated.
 *   To add one (Stripe, PayHere, etc.), implement a provider here, create a checkout session,
 *   and confirm payment through a signed webhook route that sets Payment/Order paymentStatus = PAID.
 */
export function resolveProvider(method: PaymentMethod): { provider: string } {
  if (method === "COD") return { provider: "COD" };
  throw new HttpError(501, "Online payments are not configured yet. Use cash on delivery or integrate a payment provider.");
}
