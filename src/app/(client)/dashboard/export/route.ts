import { requireUser } from "@/server/guards";
import { exportMyData } from "@/server/services/privacy";

export const dynamic = "force-dynamic";

/** Downloads the signed-in client's own events, guests and RSVPs as JSON. */
export async function GET() {
  const user = await requireUser();
  const data = await exportMyData(user.id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="my-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
