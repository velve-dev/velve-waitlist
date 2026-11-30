import { Link2Off } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { ConfirmPrompt } from "@/components/confirm-prompt";
import { MessagePage } from "@/components/message-page";
import { PageShell } from "@/components/page-shell";
import { brokenConfirmLink } from "@/content/copy";
import { isValidConfirmToken } from "@/server/confirm";
import { getServices } from "@/server/services";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ConfirmPage({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;

  if (!isValidConfirmToken(token, getServices())) {
    return (
      <MessagePage
        icon={<Link2Off size={22} strokeWidth={2} />}
        tone="muted"
        title={brokenConfirmLink.title}
        body={brokenConfirmLink.body}
      />
    );
  }

  return (
    <PageShell>
      <ConfirmPrompt token={token} />
    </PageShell>
  );
}
