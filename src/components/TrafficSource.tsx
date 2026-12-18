"use client";

import { useEffect } from "react";
import { SOURCE_COOKIE, cleanSource, sourceFromHost } from "@/lib/trafficSource";

// Notes where this visitor came from (UTM tag or referring site) in a 30-day cookie.
// Checkout copies it onto the Stripe payment and the new-order email, so each sale shows its platform.
export function TrafficSource() {
  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search);
      const utm = q.get("utm_source");
      // A referring platform beats a generic "buffer" tag (Buffer can add its own name as utm_source).
      let fromRef = "";
      if (document.referrer) {
        const host = new URL(document.referrer).host;
        if (host && host !== location.host && !/(^|\.)stripe\.com$/.test(host)) fromRef = sourceFromHost(host);
      }
      const tagged = utm ? cleanSource(utm) : "";
      const source = tagged && !(tagged === "buffer" && fromRef) ? tagged : fromRef;
      const has = document.cookie.split("; ").some((c) => c.startsWith(`${SOURCE_COOKIE}=`));
      if (source || !has) {
        const campaign = (q.get("utm_campaign") ?? "").replace(/[|;]/g, "").slice(0, 80);
        document.cookie = `${SOURCE_COOKIE}=${encodeURIComponent(`${source || "direct"}|${campaign}`)}; max-age=${30 * 86400}; path=/; samesite=lax; secure`;
      }
    } catch {
      // Never break the page over this.
    }
  }, []);
  return null;
}
