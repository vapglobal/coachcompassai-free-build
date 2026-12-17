import { Helmet } from "react-helmet-async";

const SITE_URL = "https://coachcompass.engineware.ai";

interface SeoProps {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
  type?: "website" | "article";
}

export function Seo({ title, description, path, noindex, type = "website" }: SeoProps) {
  const url = `${SITE_URL}${path}`;
  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      {noindex && <meta name="robots" content="noindex, follow" />}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content={type} />
      <meta property="og:url" content={url} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta property="og:image" content={`${SITE_URL}/og-cover.jpg?v=2026-11-14`} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta name="twitter:image" content={`${SITE_URL}/og-cover.jpg?v=2026-11-14`} />
    </Helmet>
  );
}

export default Seo;
