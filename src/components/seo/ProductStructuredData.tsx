import { Helmet } from "react-helmet-async";

const SITE_URL = "https://coachcompass.engineware.ai";

const organization = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: "CoachCompass",
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/brand/icon-512.png`,
  description: "Youth sports team management software for coaches, staff, players and families.",
  parentOrganization: { "@type": "Organization", name: "engineware.ai" },
};

const software = {
  "@type": "SoftwareApplication",
  "@id": `${SITE_URL}/#software`,
  name: "CoachCompass",
  url: `${SITE_URL}/`,
  applicationCategory: "SportsApplication",
  applicationSubCategory: "Youth sports team management",
  operatingSystem: "Web, iOS and Android",
  description: "Plan rosters, lineups, rotations, games, practices and team communication for flag football, basketball, baseball and soccer.",
  featureList: [
    "Roster and player profiles",
    "Lineup and rotation planning",
    "Live game statistics",
    "Play and formation design",
    "Season scheduling",
    "Team media management",
    "Offline access",
  ],
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  publisher: { "@id": `${SITE_URL}/#organization` },
};

const faqItems = [
  ["What is CoachCompass?", "CoachCompass is a youth and club sports team management app for rosters, lineups, live statistics, play design, scheduling and team media."],
  ["Which sports does CoachCompass support?", "Flag football and basketball are available now, with baseball and soccer experiences rolling out."],
  ["Does CoachCompass work without a signal?", "Yes. CoachCompass is designed to keep core sideline workflows available offline and sync when a connection returns."],
  ["Is team information private?", "Team information is protected behind sign-in and role-based access for invited team members."],
];

const faq = {
  "@type": "FAQPage",
  "@id": `${SITE_URL}/#faq`,
  mainEntity: faqItems.map(([name, text]) => ({
    "@type": "Question",
    name,
    acceptedAnswer: { "@type": "Answer", text },
  })),
};

interface ProductStructuredDataProps {
  pageName: string;
  pagePath: string;
  pageDescription: string;
  videoJsonLd?: Record<string, unknown>;
}

export function ProductStructuredData({ pageName, pagePath, pageDescription, videoJsonLd }: ProductStructuredDataProps) {
  const pageUrl = `${SITE_URL}${pagePath}`;
  const graph: Record<string, unknown>[] = [
    organization,
    software,
    faq,
    {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
      url: pageUrl,
      name: pageName,
      description: pageDescription,
      isPartOf: { "@id": `${SITE_URL}/#software` },
      about: { "@id": `${SITE_URL}/#software` },
    },
  ];

  if (videoJsonLd) {
    graph.push({
      ...videoJsonLd,
      "@id": `${SITE_URL}/#product-video`,
      publisher: { "@id": `${SITE_URL}/#organization` },
    });
  }

  return (
    <Helmet>
      <script type="application/ld+json">
        {JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")}
      </script>
    </Helmet>
  );
}
