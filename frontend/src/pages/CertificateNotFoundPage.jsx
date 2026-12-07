import SEO from "../shared/seo/SEO";
import SpaceBackground from "../shared/components/background/SpaceBackground";
import { NotFoundPage } from "../features/certificate/components";

const PAGE_TITLE = "Certificate Not Found · Jamia Academy";
const PAGE_DESCRIPTION =
  "No matching Jamia Academy certificate record was found for the submitted details.";

export default function CertificateNotFoundPage() {
  const canonicalUrl = "https://www.jamiaacademy.in/certificate/not-found";

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: canonicalUrl,
    isPartOf: { "@type": "Organization", name: "Jamia Academy" },
  };

  return (
    <>
      <SEO
        title={PAGE_TITLE}
        description={PAGE_DESCRIPTION}
        path="/certificate/not-found"
        robots="noindex, follow"
        imageAlt="Jamia Academy certificate not found"
        structuredData={structuredData}
      />
      <div className="relative min-h-screen w-full overflow-hidden">
        <SpaceBackground />
        <main className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-4 py-18 sm:px-6">
          <NotFoundPage />
        </main>
      </div>
    </>
  );
}
