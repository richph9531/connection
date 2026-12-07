export const dynamic = "force-dynamic";

// Simple uptime check. Public, touches no database and returns no member data.
export async function GET() {
  return new Response("ok", {
    status: 200,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
