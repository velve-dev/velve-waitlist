import type { ReactNode, Ref } from "react";
import { IconTile } from "./icon-tile";

export function Notice({
  icon,
  tone,
  title,
  children,
  titleRef,
}: {
  icon: ReactNode;
  tone: "primary" | "live" | "muted";
  title: string;
  children: ReactNode;
  titleRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <section className="flex flex-col items-center gap-2">
      <IconTile tone={tone} spacing="compact">
        {icon}
      </IconTile>
      <h2
        ref={titleRef}
        tabIndex={titleRef === undefined ? undefined : -1}
        className="m-0 text-20 leading-[1.35] font-semibold tracking-[-0.01em] focus:outline-none"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

export function NoticeText({ children }: { children: ReactNode }) {
  return <p className="m-0 text-14 leading-[1.55] text-muted">{children}</p>;
}
