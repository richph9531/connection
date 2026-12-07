import { describe, expect, it } from "vitest";
import { dottedHrefs, NO_ALERTS, sectionFor, toNavAlerts } from "./alerts";

describe("nav alerts", () => {
  it("maps pages to their menu section", () => {
    expect(sectionFor("/partner")).toBe("partner");
    expect(sectionFor("/feed")).toBe("community");
    expect(sectionFor("/moderation")).toBe("moderation");
    expect(sectionFor("/checkin")).toBeNull();
    expect(sectionFor("/feedback")).toBeNull();
  });

  it("dots the partner item for a request or a shared update", () => {
    expect(dottedHrefs({ ...NO_ALERTS, partnerRequest: true }, "/checkin")).toEqual(["/partner"]);
    expect(dottedHrefs({ ...NO_ALERTS, partnerUpdate: true }, "/checkin")).toEqual(["/partner"]);
  });

  it("never dots the page being viewed", () => {
    const all = { partnerRequest: true, partnerUpdate: true, community: true, moderation: true };
    expect(dottedHrefs(all, "/feed")).toEqual(["/partner", "/moderation"]);
    expect(dottedHrefs(all, "/checkin")).toEqual(["/partner", "/feed", "/moderation"]);
    expect(dottedHrefs(NO_ALERTS, "/checkin")).toEqual([]);
  });

  it("treats a missing row as no alerts", () => {
    expect(toNavAlerts(null)).toEqual(NO_ALERTS);
    expect(toNavAlerts({ partner_request: false, partner_update: true, community: false, moderation: true })).toEqual({
      ...NO_ALERTS,
      partnerUpdate: true,
      moderation: true,
    });
  });
});
