export type NavAlerts = {
  partnerRequest: boolean;
  partnerUpdate: boolean;
  community: boolean;
  moderation: boolean;
};

export const NO_ALERTS: NavAlerts = { partnerRequest: false, partnerUpdate: false, community: false, moderation: false };

export type NavSection = "partner" | "community" | "moderation";

const SECTION_HREFS: Record<NavSection, string> = {
  partner: "/partner",
  community: "/feed",
  moderation: "/moderation",
};

export function sectionFor(pathname: string): NavSection | null {
  const match = Object.entries(SECTION_HREFS).find(([, href]) => pathname === href || pathname.startsWith(`${href}/`));
  return match ? (match[0] as NavSection) : null;
}

/** Menu links that should show a dot. The page being viewed never does: the member is already looking at it. */
export function dottedHrefs(alerts: NavAlerts, pathname: string): string[] {
  const hrefs = [
    (alerts.partnerRequest || alerts.partnerUpdate) && SECTION_HREFS.partner,
    alerts.community && SECTION_HREFS.community,
    alerts.moderation && SECTION_HREFS.moderation,
  ].filter((href): href is string => Boolean(href));
  const current = sectionFor(pathname);
  return hrefs.filter((href) => !current || href !== SECTION_HREFS[current]);
}

type AlertRow = { partner_request: boolean; partner_update: boolean; community: boolean; moderation: boolean };

export function toNavAlerts(row: AlertRow | null | undefined): NavAlerts {
  if (!row) return NO_ALERTS;
  return {
    partnerRequest: row.partner_request,
    partnerUpdate: row.partner_update,
    community: row.community,
    moderation: row.moderation,
  };
}
