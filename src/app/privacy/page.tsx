import type { Metadata } from "next";
import { LegalArticle, TextSections } from "@/components/legal-article";
import { privacy } from "@/content/legal";

export const metadata: Metadata = { title: `${privacy.title} · Velve` };

export default function PrivacyPage() {
  return (
    <LegalArticle title={privacy.title} subline={privacy.subline} updated={privacy.updated}>
      <TextSections sections={privacy.sections} />
    </LegalArticle>
  );
}
