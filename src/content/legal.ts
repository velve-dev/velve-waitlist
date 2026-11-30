// Imprint and privacy texts, approved word for word.
export const pendingLegalReview: readonly string[] = [];

export const imprint = {
  title: "Imprint",
  subline: "Boring but important, and kept as short as possible.",
  sections: [
    {
      heading: "Provider · § 5 DDG",
      lines: [
        "Velve is a product of Levo Studio",
        "Julius Grimm",
        "Europaplatz 2/1, 72072 Tübingen, Germany",
      ],
      tone: "primary",
    },
    {
      heading: "Contact",
      lines: ["hello@velve.dev", "+49 176 61028522"],
      tone: "primary",
    },
    {
      heading: "Responsible for content",
      lines: ["Julius Grimm, address as above"],
      tone: "primary",
    },
    {
      heading: "Liability",
      lines: [
        "We are responsible for our own content under general law. We have no influence over external sites we link to and are not responsible for their content. As soon as we learn of a legal violation, we remove the content or link in question.",
      ],
      tone: "muted",
    },
    {
      heading: "Copyright",
      lines: [
        "Content on this site is subject to German copyright law. Velve's source code is published under the licence stated in each repository.",
      ],
      tone: "muted",
    },
  ],
} as const;

export const privacy = {
  title: "Privacy",
  subline:
    "Short version: we store your email and, if you give it, your first name. We use them to send you updates.",
  updated: "last updated 30 nov 2026",
  sections: [
    {
      heading: "Who is responsible",
      text: "Velve is a product of Levo Studio, Julius Grimm, Europaplatz 2/1, 72072 Tübingen, Germany. For anything about your data, write to hello@velve.dev.",
    },
    {
      heading: "What we store and why",
      text: "Your email address, and your first name if you enter it, so we can confirm your sign-up, greet you properly, using the part of your email address before the @ if you give no first name, and send you updates. Legal basis is your consent, Art. 6(1)(a) GDPR. We also keep when you signed up and confirmed, together with the version of the consent text you agreed to, so we can prove you asked for the emails. Legal basis is our legitimate interest, Art. 6(1)(f) GDPR. To prevent abuse, the server also processes a salted hash of your network address and of your email address, which cannot be reversed without our secret key. The hashes live only briefly in the server's memory, at most one day, and are never stored or logged. Legal basis is our legitimate interest in protecting the waitlist from abuse, Art. 6(1)(f) GDPR.",
    },
    {
      heading: "Where it lives and who helps",
      text: "Levo Studio runs this website on Scaleway Serverless Containers in Amsterdam. Scaleway SAS, 8 rue de la Ville-l'Évêque, 75008 Paris, France, provides the infrastructure under a data processing agreement. To deliver each page, Scaleway processes your IP address and may keep it in its own platform logs. Legal basis is our legitimate interest in running the site, Art. 6(1)(f) GDPR. The list itself is kept at Brevo, operated by Sendinblue SAS, 17 rue Salneuve, 75017 Paris, France, which stores your address in the EU and sends our emails on our behalf under a data processing agreement. As part of sending them, Brevo keeps logs of these emails with the recipient address, the time and the delivery status, for as long as its settings and its own privacy policy provide. Brevo counts email opens and clicks only anonymously, as totals that are never linked to you. Page views are counted with Umami, which Levo Studio runs on the same Scaleway infrastructure, without cookies, IP addresses or profiles.",
    },
    {
      heading: "How long we keep it",
      text: "Until you unsubscribe or ask us to delete it, then it is deleted, not just hidden. The proof of your sign-up and confirmation is kept with your address for as long as you are on the list and is deleted together with it. If you never confirm, your address never makes it onto the list. The application's logs contain no email addresses, names or IP addresses, stay with our hosting provider in the EU and are not used for analytics. Scaleway may process IP addresses in its own platform logs, as described under hosting above. This site sets no cookies and loads nothing from anyone else.",
    },
    {
      heading: "Your rights",
      text: "You can ask what we store and have it corrected, deleted, restricted or handed to you (Art. 15 to 18 and 20 GDPR), object to processing (Art. 21) and withdraw consent any time with the unsubscribe link in every email (Art. 7(3)). Write to hello@velve.dev. You can also complain to a data protection authority, for example the State Commissioner for Data Protection Baden-Württemberg.",
    },
  ],
} as const;

export const accessibility = {
  title: "Accessibility",
  subline:
    "Everyone should be able to join the waitlist, whatever device or assistive technology they use.",
  updated: "last updated 30 nov 2026",
  sections: [
    {
      heading: "Our target",
      text: "This website aims to meet the Web Content Accessibility Guidelines (WCAG) 2.1 at level AA, the level the European standard EN 301 549 refers to. This covers every page of the site.",
    },
    {
      heading: "How we check it",
      text: "Every change runs automated accessibility checks with axe on every page and state, at screen widths of 375, 768 and 1280 pixels, before it can go live. Automated tests also check that keyboard focus stays visible and moves to new messages, and that animations stop when your device asks for reduced motion. We have not tested the site with a screen reader yet.",
    },
    {
      heading: "Known limitations",
      text: "Automated checks cannot find every barrier. The emails we send are not covered by them, and the sign-up form and the confirm and unsubscribe buttons need JavaScript. We know of no other barriers.",
    },
    {
      heading: "Report a barrier",
      text: "If something on this site is hard or impossible for you to use, write to hello@velve.dev. We reply within two weeks and tell you how we will fix it or how else we can help.",
    },
    {
      heading: "If our answer does not help",
      text: "In Germany, the market surveillance authority of the federal states for the accessibility of products and services (MLBF) in Magdeburg oversees accessibility requirements and takes complaints.",
    },
  ],
} as const;
