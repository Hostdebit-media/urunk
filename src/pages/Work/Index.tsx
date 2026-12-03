import React from 'react';
import SEO from '../../components/SEO';
import { buildArticleSchema } from '../../components/SEO/StructuredData';
import { Link } from 'react-router-dom';
import { caseStudies } from '../../data/caseStudies';
import ImageWithSkeleton from '../../components/ImageWithSkeleton';
import Section from '../../components/ui/Section';
import Hairline from '../../components/ui/Hairline';

const getImageName = (slug: string) => {
  if (slug === "travel-morocco-services" || slug === "circuit-sahara-maroc") return "sahara-camel";
  if (slug === "nomad-eats-catering" || slug === "traiteur-casablanca") return "moroccan-catering";
  if (slug === "art-house-marrakech" || slug === "atelier-poterie-marrakech") return "marrakech-pottery";
  return undefined;
};

export default function WorkIndex() {
  const schema = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      "@id": "https://urunk.com/en/work#webpage",
      "name": "Work & Client Case Studies | Urunk",
      "description": "Explore illustrative acquisition frameworks for Moroccan hotels, riads, tour operators and B2B businesses. Each example identifies assumptions, actions and measurement criteria.",
      "url": "https://urunk.com/en/work",
      "inLanguage": "en-US"
    },
    buildArticleSchema({
      type: 'Article',
      url: 'https://urunk.com/en/work',
      headline: 'Work & Client Case Studies | Urunk',
      description: "Explore illustrative acquisition frameworks for Moroccan hotels, riads, tour operators and B2B businesses. Each example identifies assumptions, actions and measurement criteria.",
      datePublished: '2026-01-18',
      lang: 'en'
    })
  ];

  return (
    <div className="w-full bg-bg-light text-primary">
      <SEO
        title="Work & Client Case Studies | Urunk"
        description="Explore illustrative acquisition frameworks for Moroccan hotels, riads, tour operators and B2B businesses. Each example identifies assumptions, actions and measurement criteria."
        schema={schema}
      />

      <Section tone="dark" className="pt-28 md:pt-36">
        <div className="max-w-4xl">
          <p className="text-sm font-medium text-bg-light/75 mb-4">
            Work &amp; Illustrative Frameworks
          </p>
          <h1 className="font-serif text-bg-light mb-6 text-balance">
            Our <span className="italic">Work</span>
          </h1>
          <p className="text-lg md:text-xl text-bg-light/85 max-w-[62ch] leading-relaxed mb-8">
            Illustrative acquisition frameworks for hotels, riads, tour operators and B2B businesses in Morocco. They explain the challenge, proposed actions, measurement criteria and limitations.
          </p>

          <div className="bg-primary-light/80 border border-white/20 p-6 md:p-8 rounded-sm">
            <p className="text-sm font-semibold text-accent uppercase tracking-wider mb-2">
              Illustrative Scenarios
            </p>
            <p className="text-base text-bg-light/95 leading-relaxed m-0 font-medium">
              The frameworks below are illustrative scenarios unless explicitly identified as verified client results. They explain how to define cost per acquisition (CPA), direct booking share, local search visibility and return on ad spend (ROAS). Numerical examples are assumptions, not client outcomes or guarantees.
            </p>
          </div>
        </div>
      </Section>

      <Section tone="alt" className="border-b border-border-subtle">
        <div className="max-w-[68ch]">
          <p className="text-sm font-medium text-accent mb-3">
            Methodology &amp; Execution Standards
          </p>
          <h2 className="font-serif text-primary mb-4 text-balance">
            How Urunk Architectures Drive Direct Growth
          </h2>
          <p className="text-primary/85 leading-relaxed mb-5">
            The frameworks below are illustrative scenarios unless explicitly identified as verified client results. They explain how to define cost per acquisition (CPA), direct booking share, local search visibility and return on ad spend (ROAS). The assumptions should be replaced with each business's own data.
          </p>
          <p className="text-primary/85 leading-relaxed mb-10">
            The frameworks below are illustrative scenarios for hospitality and B2B businesses. Each outlines the challenge, proposed actions, measurement criteria and assumptions. Numerical targets are not verified client outcomes or performance guarantees.
          </p>

          <Hairline className="mb-8" />

          <h3 className="font-serif text-primary mb-6">
            Our Agency Capabilities &amp; Pillars
          </h3>
          <div className="grid sm:grid-cols-2 gap-8 text-[15px]">
            <div>
              <h4 className="font-semibold text-primary mb-2">
                1. Direct Booking Optimizations
              </h4>
              <p className="text-sm text-primary/80 leading-relaxed">
                We assess the existing booking engine and supported integration options, then test the agreed booking, cancellation and payment flows. Direct bookings may avoid OTA commission, but payment, technology and acquisition costs can still apply.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-primary mb-2">
                2. Localized Search Authority
              </h4>
              <p className="text-sm text-primary/80 leading-relaxed">
                We map relevant searches to useful service and location pages, then monitor visibility using available search data. Rankings depend on competition, relevance and other factors; no placement is guaranteed.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-primary mb-2">
                3. Responsive Edge Engineering
              </h4>
              <p className="text-sm text-primary/80 leading-relaxed">
                We optimize images, scripts and delivery, then measure performance on representative pages and devices. Actual load times depend on the page, network, device and third-party services.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-primary mb-2">
                4. Data Auditing &amp; Compliance
              </h4>
              <p className="text-sm text-primary/80 leading-relaxed">
                We review accessibility, security headers and consent-aware analytics against the agreed requirements. Tracking coverage depends on user consent, available access and the systems used.
              </p>
            </div>
          </div>
        </div>
      </Section>

      <Section tone="light">
        <Hairline />
        {caseStudies.map((study) => (
          <div key={study.slug}>
            <article className="py-10 md:py-12 grid md:grid-cols-12 gap-8 items-start">
              <div className="md:col-span-4">
                <div className="aspect-[16/10] bg-bg-alt overflow-hidden border border-border-subtle rounded-sm">
                  <ImageWithSkeleton
                    src={study.heroImage}
                    imageName={getImageName(study.slug)}
                    alt={study.topicName}
                    width={400}
                    height={250}
                    loading="lazy"
                    className="w-full h-full"
                    imgClassName="object-cover"
                    sizes="(max-width: 768px) 100vw, 380px"
                  />
                </div>
              </div>

              <div className="md:col-span-8 max-w-[68ch]">
                <p className="text-sm font-medium text-accent mb-2">
                  {study.industry}
                </p>
                <h2 className="font-serif text-[28px] leading-snug text-primary mb-3">
                  <Link to={`/en/work/${study.slug}`}>{study.topicName}</Link>
                </h2>
                <p className="text-primary/80 leading-relaxed mb-5">
                  {study.businessScenario}
                </p>
                <p className="text-sm text-primary/70 mb-4">
                  <span className="font-medium text-primary">Target metric benchmark:</span>{" "}
                  <span className="tabular-nums">{study.recommendedKPIs[0].metric}</span>
                </p>
                <div>
                  <Link
                    to={`/en/work/${study.slug}`}
                    className="inline-flex items-center text-accent font-semibold hover:underline text-sm"
                  >
                    Explore full case study &rarr;
                  </Link>
                </div>
              </div>
            </article>
            <Hairline />
          </div>
        ))}
      </Section>
    </div>
  );
}
