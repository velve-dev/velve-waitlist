import type { Metadata } from "next";
import { LegalArticle, TextSections } from "@/components/legal-article";
import { accessibility } from "@/content/legal";

export const metadata: Metadata = { title: `${accessibility.title} · Velve` };

export default function AccessibilityPage() {
  return (
    <LegalArticle
      title={accessibility.title}
      subline={accessibility.subline}
      updated={accessibility.updated}
    >
      <TextSections sections={accessibility.sections} />
    </LegalArticle>
  );
}
