import { NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
    }

    // Get Stripe customer ID + billing_model from property settings
    const supabase = createAdminClient();
    const { data: properties } = await supabase
      .from("properties")
      .select("settings, billing_model")
      .contains("settings", { owner_user_id: auth.user.id })
      .limit(1);

    const settings = properties?.[0]?.settings as {
      stripe_customer_id?: string;
      stripe_subscription_id?: string;
      plan?: string;
    } | null;

    const newBillingEnabled = process.env.NEW_BILLING_ENABLED === "true";
    const billingModel = (properties?.[0]?.billing_model as string | undefined) ?? "legacy";

    const stripeCustomerId = settings?.stripe_customer_id;

    if (!stripeCustomerId) {
      return NextResponse.json({
        subscription: null,
        paymentMethod: null,
        invoices: [],
        newBillingEnabled,
        billingModel,
      });
    }

    // Fetch subscription details
    let subscription = null;
    if (settings?.stripe_subscription_id) {
      try {
        const sub = await stripe.subscriptions.retrieve(settings.stripe_subscription_id) as unknown as Record<string, unknown>;
        const items = sub.items as { data: Array<{ price: { recurring?: { interval: string }; unit_amount?: number; currency?: string } }> };
        subscription = {
          id: sub.id as string,
          status: sub.status as string,
          currentPeriodEnd: (sub.current_period_end as number) || 0,
          cancelAtPeriodEnd: (sub.cancel_at_period_end as boolean) || false,
          plan: ((sub.metadata as Record<string, string>)?.plan) || settings.plan || "free",
          interval: items.data[0]?.price?.recurring?.interval || "month",
          amount: items.data[0]?.price?.unit_amount || 0,
          currency: items.data[0]?.price?.currency || "eur",
        };
      } catch {
        // Subscription might have been deleted
      }
    }

    // Fetch default payment method
    let paymentMethod = null;
    try {
      const customer = await stripe.customers.retrieve(stripeCustomerId);
      if (!("deleted" in customer) && customer.invoice_settings?.default_payment_method) {
        const pm = await stripe.paymentMethods.retrieve(
          customer.invoice_settings.default_payment_method as string
        );
        if (pm.card) {
          paymentMethod = {
            brand: pm.card.brand,
            last4: pm.card.last4,
            expMonth: pm.card.exp_month,
            expYear: pm.card.exp_year,
          };
        }
      }
    } catch {
      // Customer might not have a payment method
    }

    // Fetch recent invoices
    let invoices: Array<{
      id: string;
      date: number;
      amount: number;
      currency: string;
      status: string;
      pdfUrl: string | null;
    }> = [];
    try {
      const stripeInvoices = await stripe.invoices.list({
        customer: stripeCustomerId,
        limit: 12,
      });
      invoices = stripeInvoices.data.map((inv) => ({
        id: inv.id,
        date: inv.created,
        amount: inv.amount_paid || inv.total || 0,
        currency: inv.currency,
        status: inv.status || "unknown",
        pdfUrl: inv.invoice_pdf || null,
      }));
    } catch {
      // Invoices might not be available
    }

    return NextResponse.json({ subscription, paymentMethod, invoices, newBillingEnabled, billingModel });
  } catch (err) {
    console.error("[api/stripe/billing]", err);
    return NextResponse.json({ error: "Failed to load billing data" }, { status: 500 });
  }
}
