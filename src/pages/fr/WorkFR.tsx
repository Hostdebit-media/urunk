import React from "react";
import SEO from "../../components/SEO";
import { buildArticleSchema } from "../../components/SEO/StructuredData";
import { Link } from "react-router-dom";
import { caseStudies } from "../../data/caseStudies";
import ImageWithSkeleton from "../../components/ImageWithSkeleton";
import Section from "../../components/ui/Section";
import Hairline from "../../components/ui/Hairline";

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
      "@id": "https://urunk.com/realisations#webpage",
      "name": "Réalisations & Études de Cas | Urunk",
      "description": "Découvrez des scénarios pédagogiques d’acquisition pour les hôtels, riads, tour-opérateurs et entreprises B2B au Maroc. Chaque exemple précise ses hypothèses, les actions proposées et les indicateurs de mesure.",
      "url": "https://urunk.com/realisations",
      "inLanguage": "fr-MA"
    },
    buildArticleSchema({
      type: "Article",
      url: "https://urunk.com/realisations",
      headline: "Réalisations & Études de Cas Clients | Urunk",
      description: "Découvrez des scénarios pédagogiques d’acquisition pour les hôtels, riads, tour-opérateurs et entreprises au Maroc, avec leurs hypothèses et leurs limites.",
      datePublished: "2026-01-18",
      lang: "fr"
    })
  ];

  return (
    <div className="w-full bg-bg-light text-primary">
      <SEO
        title="Réalisations & Études de Cas Clients | Urunk"
        description="Découvrez des scénarios pédagogiques d’acquisition pour les hôtels, riads, tour-opérateurs et entreprises au Maroc, avec leurs hypothèses et leurs limites."
        schema={schema}
      />

      <Section tone="dark" className="pt-28 md:pt-36">
        <div className="max-w-4xl">
          <p className="text-sm font-medium text-bg-light/75 mb-4">
            Réalisations &amp; Scénarios Illustratifs
          </p>
          <h1 className="font-serif text-bg-light mb-6 text-balance">
            Nos <span className="italic">Réalisations</span>
          </h1>
          <p className="text-lg md:text-xl text-bg-light/85 max-w-[62ch] leading-relaxed mb-8">
            Les exemples ci-dessous sont des scénarios pédagogiques, sauf indication explicite de résultats clients vérifiés. Ils présentent les enjeux, les actions proposées, les indicateurs de mesure et les limites.
          </p>

          <div className="bg-primary-light/80 border border-white/20 p-6 md:p-8 rounded-sm">
            <p className="text-sm font-semibold text-accent uppercase tracking-wider mb-2">
              Scénarios Illustratifs
            </p>
            <p className="text-base text-bg-light/95 leading-relaxed m-0 font-medium">
              Les scénarios ci-dessous sont pédagogiques, sauf indication explicite de résultats clients vérifiés. Ils expliquent comment définir le coût d'acquisition, la part des réservations directes, la visibilité locale et le ROAS. Les chiffres sont des hypothèses, pas des résultats clients.
            </p>
          </div>
        </div>
      </Section>

      <Section tone="alt" className="border-b border-border-subtle">
        <div className="max-w-[68ch]">
          <p className="text-sm font-medium text-accent mb-3">
            Méthodologie &amp; Standards d&apos;Exécution
          </p>
          <h2 className="font-serif text-primary mb-4 text-balance">
            Comment les Architectures Urunk Propulsent Votre Croissance Directe
          </h2>
          <p className="text-primary/85 leading-relaxed mb-5">
            Les dossiers ci-dessous sont des scénarios pédagogiques pour les secteurs hôteliers, touristiques et B2B au Maroc. Ils présentent les enjeux, les actions proposées, les indicateurs de mesure et les hypothèses. Les résultats chiffrés ne sont pas des résultats clients vérifiés.
          </p>
          <p className="text-primary/85 leading-relaxed mb-10">
            Les scénarios distinguent les réservations directes des demandes de devis B2B. Pour chaque projet, le coût d’acquisition, la qualité des demandes et les limites d’attribution doivent être définis avant de comparer les résultats.
          </p>

          <Hairline className="mb-8" />

          <h3 className="font-serif text-primary mb-6">
            Nos Domaines d&apos;Expertise &amp; Piliers d&apos;Action
          </h3>
          <div className="grid sm:grid-cols-2 gap-8 text-[15px]">
            <div>
              <h4 className="font-semibold text-primary mb-2">
                1. Optimisation des Réservations Directes
              </h4>
              <p className="text-sm text-primary/80 leading-relaxed">
                Nous vérifions les possibilités d’intégration du moteur de réservation et testons les parcours convenus : disponibilité, réservation, annulation et paiement. Une réservation directe peut éviter une commission OTA, mais d’autres frais peuvent s’appliquer.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-primary mb-2">
                2. Autorité de Recherche Locale
              </h4>
              <p className="text-sm text-primary/80 leading-relaxed">
                Nous relions les recherches pertinentes aux pages de services et de zones, puis suivons la visibilité avec les données disponibles. Le classement dépend de la concurrence, de la pertinence et d’autres facteurs ; aucun positionnement n’est garanti.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-primary mb-2">
                3. Ingénierie Edge &amp; Vitesse de Pointe
              </h4>
              <p className="text-sm text-primary/80 leading-relaxed">
                Nous optimisons les images, les scripts et la diffusion, puis mesurons les performances sur des pages et appareils représentatifs. Les temps de chargement dépendent de la page, du réseau, de l’appareil et des services tiers.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-primary mb-2">
                4. Conformité &amp; Protection des Données
              </h4>
              <p className="text-sm text-primary/80 leading-relaxed">
                Nous vérifions l’accessibilité, les en-têtes de sécurité et les paramètres de mesure avec consentement selon les exigences convenues. La couverture du suivi dépend du consentement, des accès et des outils utilisés.
              </p>
            </div>
          </div>
        </div>
      </Section>

      <Section tone="light">
        <Hairline />
        {caseStudies.map((study) => {
          const industry = study.frIndustry;
          const topicName = study.frTopicName;
          const scenario = study.frBusinessScenario;
          const kpi = study.frRecommendedKPIs[0];

          return (
            <div key={study.frSlug}>
              <article className="py-10 md:py-12 grid md:grid-cols-12 gap-8 items-start">
                <div className="md:col-span-4">
                  <div className="aspect-[16/10] bg-bg-alt overflow-hidden border border-border-subtle rounded-sm">
                    <ImageWithSkeleton
                      src={study.heroImage}
                      imageName={getImageName(study.slug)}
                      alt={topicName}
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
                  <p className="text-sm font-medium text-accent mb-2">{industry}</p>
                  <h2 className="font-serif text-[28px] leading-snug text-primary mb-3">
                    <Link to={`/realisations/${study.frSlug}`}>{topicName}</Link>
                  </h2>
                  <p className="text-sm text-primary/70 mb-4">
                    <span className="font-medium text-primary">Cible métrique indicative :</span>{" "}
                    <span className="tabular-nums">{kpi.metric}</span>
                  </p>
                  <div>
                    <Link
                      to={`/realisations/${study.frSlug}`}
                      className="inline-flex items-center text-accent font-semibold hover:underline text-sm"
                    >
                      Consulter l&apos;étude de cas complète &rarr;
                    </Link>
                  </div>
                </div>
              </article>
              <Hairline />
            </div>
          );
        })}
      </Section>
    </div>
  );
}
