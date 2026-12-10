import { useSubscription } from "@/hooks/use-workspace";
import { daysUntil } from "@/lib/billing";

/** Tells company users when their trial/subscription has lapsed; the database already refuses new records then. */
export function SubscriptionBanner() {
  const s = useSubscription().data;
  if (!s || s.plan === "Demo") return null;
  const trialLeft = s.status === "trial" ? daysUntil(s.trial_ends_on) : null;
  const renewal = s.status === "active" ? daysUntil(s.renewal_date) : null;
  let msg = "";
  if (s.status === "past_due" || s.status === "cancelled") msg = `Your subscription is ${s.status.replace("_", " ")}. You can view records, but new entries are paused. Contact Skapare to reactivate.`;
  else if (trialLeft !== null && trialLeft < 0) msg = "Your trial has ended. You can view records, but new entries are paused until the subscription is activated.";
  else if (trialLeft !== null && trialLeft <= 7) msg = `Your trial ends in ${trialLeft} day${trialLeft === 1 ? "" : "s"}.`;
  else if (renewal !== null && renewal < -7) msg = "Your renewal is overdue. New entries are paused until it is renewed.";
  else if (renewal !== null && renewal <= 14) msg = `Your subscription renews ${renewal < 0 ? `${-renewal} days ago (grace period)` : `in ${renewal} days`}.`;
  if (!msg) return null;
  return <div role="status" className="mb-4 rounded-lg border border-accent/40 bg-accent/10 px-4 py-2 text-sm">{msg}</div>;
}
