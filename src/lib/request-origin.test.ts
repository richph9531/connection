import type { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { requestOrigin } from "./request-origin";

function req(headers: Record<string, string>, origin = "http://localhost:3000"): NextRequest {
  return {
    headers: new Headers(headers),
    nextUrl: { origin, protocol: new URL(origin).protocol },
  } as unknown as NextRequest;
}

describe("requestOrigin", () => {
  it("prefers the forwarded host and protocol", () => {
    expect(requestOrigin(req({ "x-forwarded-host": "joinconnection.co.za", "x-forwarded-proto": "https" }))).toBe(
      "https://joinconnection.co.za",
    );
  });

  it("falls back to the host header and the request protocol", () => {
    expect(requestOrigin(req({ host: "127.0.0.1:3000" }))).toBe("http://127.0.0.1:3000");
  });

  it("uses the Next origin when no host header exists", () => {
    expect(requestOrigin(req({}))).toBe("http://localhost:3000");
  });
});
