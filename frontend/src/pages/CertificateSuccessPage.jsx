import SEO from "../shared/seo/SEO";
import SpaceBackground from "../shared/components/background/SpaceBackground";
import { SuccessPage } from "../features/certificate/components";

const PAGE_TITLE = "Certificate Verified · Jamia Academy";
const PAGE_DESCRIPTION =
  "Official Jamia Academy certificate verification confirmation page.";

export default function CertificateSuccessPage() {
  const canonicalUrl = "https://www.jamiaacademy.in/certificate/success";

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
        path="/certificate/success"
        robots="noindex, follow"
        imageAlt="Jamia Academy certificate verified"
        structuredData={structuredData}
      />
      <div className="relative min-h-screen w-full overflow-hidden">
        <SpaceBackground />
        <main className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-4 py-18 sm:px-6">
          <SuccessPage />
        </main>
      </div>
    </>
  );
}
