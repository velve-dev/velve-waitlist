import type { ReactNode } from "react";
import { MessageBody, type MessageBodyProps } from "./message-body";
import { MessageMain } from "./message-main";
import { PageShell } from "./page-shell";

export function MessageLayout({ children }: { children: ReactNode }) {
  return (
    <PageShell>
      <MessageMain>{children}</MessageMain>
    </PageShell>
  );
}

export function MessagePage(props: MessageBodyProps) {
  return (
    <MessageLayout>
      <MessageBody {...props} />
    </MessageLayout>
  );
}
