import { ChevronDown } from "lucide-react";

export type AeoFaqItem = {
  question: string;
  answer: string;
};

export type AeoBreadcrumbItem = {
  name: string;
  url: string;
};

export type AeoHowToStep = {
  name: string;
  text: string;
};

export type IntegrationJsonLdOptions = {
  pageUrl?: string;
  pageName?: string;
  description?: string;
  breadcrumbs?: readonly AeoBreadcrumbItem[];
  howTo?: {
    name: string;
    description: string;
    steps: readonly AeoHowToStep[];
  };
  includeCalculatorApp?: boolean;
};

/** Builds SoftwareApplication + FAQPage (+ optional WebApplication, HowTo, BreadcrumbList) JSON-LD scripts for SEO and AEO indexing. */
export function buildIntegrationJsonLdScripts(
  faqs: readonly AeoFaqItem[],
  options: IntegrationJsonLdOptions = {},
) {
  const softwareApp: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Mirai AI Clinic Assistant",
    applicationCategory: "HealthApplication",
    operatingSystem: "Web, Phone, WhatsApp",
    url: options.pageUrl ?? "https://conversationalaistudio.online/integrations",
    ...(options.description ? { description: options.description } : {}),
    offers: {
      "@type": "Offer",
      price: "750",
      priceCurrency: "INR",
      description:
        "₹750/month platform + usage-based voice AI runtime (₹6/min) & WhatsApp messaging. Free 2-week clinic pilot.",
    },
    areaServed: {
      "@type": "Country",
      name: "India",
    },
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

  const scripts: Array<{ type: string; children: string }> = [
    { type: "application/ld+json", children: JSON.stringify(softwareApp) },
    { type: "application/ld+json", children: JSON.stringify(faqPage) },
  ];

  if (options.includeCalculatorApp) {
    const calculatorApp = {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: options.pageName ?? "Clinic Missed-Call ROI Calculator",
      url: options.pageUrl ?? "https://conversationalaistudio.online/roi-calculator",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Any",
      isAccessibleForFree: true,
      description:
        options.description ??
        "Free interactive ROI calculator for Indian clinics to estimate monthly revenue lost to missed patient calls and usage-based AI receptionist costs.",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "INR",
      },
      featureList: [
        "Live consultation fee and missed-call volume sliders",
        "Dynamic usage-based AI voice and WhatsApp cost breakdown in INR",
        "Monthly and annual net profit recovery estimate",
        "Break-even consultation count and cost per recovered patient",
      ],
    };
    scripts.push({ type: "application/ld+json", children: JSON.stringify(calculatorApp) });
  }

  if (options.howTo && options.howTo.steps.length > 0) {
    const howToSchema = {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: options.howTo.name,
      description: options.howTo.description,
      step: options.howTo.steps.map((step, idx) => ({
        "@type": "HowToStep",
        position: idx + 1,
        name: step.name,
        text: step.text,
      })),
    };
    scripts.push({ type: "application/ld+json", children: JSON.stringify(howToSchema) });
  }

  if (options.breadcrumbs && options.breadcrumbs.length > 0) {
    const breadcrumbSchema = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: options.breadcrumbs.map((crumb, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: crumb.name,
        item: crumb.url,
      })),
    };
    scripts.push({ type: "application/ld+json", children: JSON.stringify(breadcrumbSchema) });
  }

  return scripts;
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
