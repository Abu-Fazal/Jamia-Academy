import SEO from "../shared/seo/SEO";
import SpaceBackground from "../shared/components/background/SpaceBackground";
import { ErrorPage } from "../features/certificate/components";

const PAGE_TITLE = "Verification Error · Jamia Academy";
const PAGE_DESCRIPTION =
  "Unable to complete Jamia Academy certificate verification right now.";

export default function CertificateErrorPage() {
  const canonicalUrl = "https://www.jamiaacademy.in/certificate/error";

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
        path="/certificate/error"
        robots="noindex, follow"
        imageAlt="Jamia Academy certificate verification error"
        structuredData={structuredData}
      />
      <div className="relative min-h-screen w-full overflow-hidden">
        <SpaceBackground />
        <main className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-4 py-18 sm:px-6">
          <ErrorPage />
        </main>
      </div>
    </>
  );
}
