import { handleConfirm } from "@/server/confirm";
import { withServices } from "@/server/route-guard";

export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return withServices((services) => handleConfirm(request, services));
}
