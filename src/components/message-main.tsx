import type { ReactNode } from "react";

export function MessageMain({ children }: { children: ReactNode }) {
  return (
    <main className="flex flex-1 justify-center px-4 pt-12 pb-[88px] desk:px-6 desk:pt-24 desk:pb-36">
      {children}
    </main>
  );
}
