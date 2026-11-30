"use client";

import { Check, CheckCheck, Link2Off, MailCheck } from "lucide-react";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import {
  alreadyIn,
  brokenConfirmLink,
  confirmed,
  confirmPrompt,
  formErrors,
  links,
} from "@/content/copy";
import { Hero } from "./hero";
import { MessageBody } from "./message-body";
import { MessageMain } from "./message-main";
import { Notice, NoticeText } from "./notice";
import { SecondaryLink } from "./secondary-link";
import { TrackSignupConfirmed } from "./track-event";

type Step =
  | { kind: "asking" }
  | { kind: "sending" }
  | { kind: "rateLimited" }
  | { kind: "failed" }
  | { kind: "invalidLink" }
  | { kind: "alreadyListed" }
  | { kind: "confirmed"; firstName: string };

async function readOutcome(response: Response): Promise<Step> {
  if (response.status === 429) return { kind: "rateLimited" };
  if (response.status === 400) return { kind: "invalidLink" };
  if (!response.ok) return { kind: "failed" };
  const body = (await response.json()) as { status?: unknown; firstName?: unknown };
  if (body.status === "alreadyListed") return { kind: "alreadyListed" };
  if (body.status === "confirmed" && typeof body.firstName === "string") {
    return { kind: "confirmed", firstName: body.firstName };
  }
  return { kind: "failed" };
}

async function requestConfirmation(token: string): Promise<Step> {
  try {
    const response = await fetch("/api/confirm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    });
    return await readOutcome(response);
  } catch {
    return { kind: "failed" };
  }
}

function ConfirmedNotice({
  firstName,
  titleRef,
}: {
  firstName: string;
  titleRef: RefObject<HTMLHeadingElement | null>;
}) {
  return (
    <Notice
      icon={<Check size={22} strokeWidth={2} />}
      tone="live"
      titleRef={titleRef}
      title={
        firstName === "" ? confirmed.title : confirmed.titleWithName.replace("{name}", firstName)
      }
    >
      <NoticeText>{confirmed.body}</NoticeText>
      <div className="flex flex-wrap justify-center gap-2 pt-4">
        <SecondaryLink href={links.threads}>{confirmed.threads.replace(" ↗", "")}</SecondaryLink>
        <SecondaryLink href={links.github}>{confirmed.github.replace(" ↗", "")}</SecondaryLink>
      </div>
      <TrackSignupConfirmed />
    </Notice>
  );
}

function AlreadyInNotice({ titleRef }: { titleRef: RefObject<HTMLHeadingElement | null> }) {
  return (
    <Notice
      icon={<CheckCheck size={22} strokeWidth={2} />}
      tone="live"
      titleRef={titleRef}
      title={alreadyIn.title}
    >
      <NoticeText>{alreadyIn.body}</NoticeText>
    </Notice>
  );
}

export function ConfirmPrompt({ token }: { token: string }) {
  const [step, setStep] = useState<Step>({ kind: "asking" });
  const resultTitle = useRef<HTMLHeadingElement>(null);
  const alertId = useId();

  useEffect(() => {
    resultTitle.current?.focus();
  }, [step.kind]);

  if (step.kind === "failed") throw new Error("confirmation_failed");

  if (step.kind === "confirmed" || step.kind === "alreadyListed") {
    return (
      <Hero>
        {step.kind === "confirmed" ? (
          <ConfirmedNotice firstName={step.firstName} titleRef={resultTitle} />
        ) : (
          <AlreadyInNotice titleRef={resultTitle} />
        )}
      </Hero>
    );
  }

  if (step.kind === "invalidLink") {
    return (
      <MessageMain>
        <MessageBody
          titleRef={resultTitle}
          icon={<Link2Off size={22} strokeWidth={2} />}
          tone="muted"
          title={brokenConfirmLink.title}
          body={brokenConfirmLink.body}
        />
      </MessageMain>
    );
  }

  async function confirm() {
    setStep({ kind: "sending" });
    setStep(await requestConfirmation(token));
  }

  return (
    <MessageMain>
      <MessageBody
        icon={<MailCheck size={22} strokeWidth={2} />}
        tone="primary"
        title={confirmPrompt.title}
        body={confirmPrompt.body}
      >
        <button
          type="button"
          onClick={() => void confirm()}
          disabled={step.kind === "sending"}
          aria-describedby={step.kind === "rateLimited" ? alertId : undefined}
          className="mt-6 h-12 w-full cursor-pointer rounded border-0 bg-accent-fill px-5 font-sans text-14 font-semibold text-on-accent desk:h-10 desk:w-auto"
        >
          {confirmPrompt.confirm}
        </button>
        {step.kind === "rateLimited" && (
          <p
            id={alertId}
            role="alert"
            className="m-0 pt-2 text-13 leading-normal font-medium text-warning"
          >
            {formErrors.rateLimited}
          </p>
        )}
      </MessageBody>
    </MessageMain>
  );
}
