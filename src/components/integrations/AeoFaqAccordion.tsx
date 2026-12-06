import { ChevronDown } from "lucide-react";

export type AeoFaqItem = {
  question: string;
  answer: string;
};

/** Builds SoftwareApplication + FAQPage JSON-LD scripts for SEO and AEO indexing. */
export function buildIntegrationJsonLdScripts(faqs: readonly AeoFaqItem[]) {
  const softwareApp = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Mirai AI Clinic Assistant",
    applicationCategory: "HealthApplication",
    operatingSystem: "Web, Phone, WhatsApp",
  };

  const faqPage = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return [
    { type: "application/ld+json", children: JSON.stringify(softwareApp) },
    { type: "application/ld+json", children: JSON.stringify(faqPage) },
  ];
}

export function AeoFaqAccordion({
  heading = "Frequently asked questions",
  subtitle,
  items,
}: {
  heading?: string;
  subtitle?: string;
  items: readonly AeoFaqItem[];
}) {
  return (
    <section
      aria-labelledby="aeo-faq-heading"
      itemScope
      itemType="https://schema.org/FAQPage"
      className="space-y-4"
    >
      <div className="space-y-1.5">
        <h2 id="aeo-faq-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {heading}
        </h2>
        {subtitle && <p className="max-w-3xl text-sm text-muted-foreground">{subtitle}</p>}
      </div>

      <div className="divide-y divide-border border-y border-border">
        {items.map((item, idx) => (
          <details
            key={item.question}
            open={idx === 0}
            itemScope
            itemProp="mainEntity"
            itemType="https://schema.org/Question"
            className="group"
          >
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-left font-medium text-foreground [&::-webkit-details-marker]:hidden">
              <span itemProp="name">{item.question}</span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div
              itemScope
              itemProp="acceptedAnswer"
              itemType="https://schema.org/Answer"
              className="pb-4"
            >
              <p
                itemProp="text"
                className="max-w-3xl text-sm leading-relaxed text-muted-foreground"
              >
                {item.answer}
              </p>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
