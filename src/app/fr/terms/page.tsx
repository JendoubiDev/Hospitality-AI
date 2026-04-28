import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";

export const metadata = { title: "Conditions d'utilisation — Bedly" };

export default function TermsPageFR() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav locale="fr" />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <article className="space-y-8">
          <header>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Conditions d&apos;utilisation</h1>
            <p className="text-sm text-muted-foreground mt-2">Derni&egrave;re mise &agrave; jour : 10 avril 2026</p>
          </header>

          <p className="text-base text-muted-foreground leading-relaxed">
            Les pr&eacute;sentes Conditions d&apos;utilisation (&laquo;&nbsp;Conditions&nbsp;&raquo;) r&eacute;gissent votre
            utilisation de la plateforme Bedly (&laquo;&nbsp;Service&nbsp;&raquo;), exploit&eacute;e par Bedly,
            Suisse (&laquo;&nbsp;nous&nbsp;&raquo;, &laquo;&nbsp;notre&nbsp;&raquo;, &laquo;&nbsp;nos&nbsp;&raquo;). En cr&eacute;ant un compte ou en
            utilisant le Service, vous acceptez les pr&eacute;sentes Conditions.
          </p>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">1. Le Service</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Bedly est une plateforme cloud de gestion des r&eacute;servations pour les petits
              &eacute;tablissements d&apos;h&eacute;bergement. Le Service comprend : un tableau de bord de
              gestion des r&eacute;servations, un widget de r&eacute;servation pour les h&ocirc;tes, des
              fonctionnalit&eacute;s d&apos;intelligence artificielle, des outils de communication et
              des services associ&eacute;s.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">2. Inscription au compte</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Vous devez avoir au moins 18 ans pour cr&eacute;er un compte</li>
              <li>Vous devez fournir des informations exactes et compl&egrave;tes</li>
              <li>Vous &ecirc;tes responsable de la s&eacute;curit&eacute; de vos identifiants de connexion</li>
              <li>Vous devez nous signaler imm&eacute;diatement tout acc&egrave;s non autoris&eacute;</li>
              <li>Un compte par gestionnaire d&apos;h&eacute;bergement (plusieurs h&eacute;bergements autoris&eacute;s avec le plan Business)</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">3. Plans et tarifs</h2>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Plan</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Prix</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Limites principales</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b border-border"><td className="px-4 py-3">Free</td><td className="px-4 py-3">&euro;0/mois</td><td className="px-4 py-3">1 chambre, 10 r&eacute;servations/mois</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Pro</td><td className="px-4 py-3">&euro;49/mois</td><td className="px-4 py-3">15 chambres, r&eacute;servations illimit&eacute;es</td></tr>
                  <tr><td className="px-4 py-3">Business</td><td className="px-4 py-3">&euro;149/mois</td><td className="px-4 py-3">50 chambres, multi-h&eacute;bergement</td></tr>
                </tbody>
              </table>
            </div>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Les prix sont en EUR et hors taxes applicables (TVA)</li>
              <li>La facturation est mensuelle, pr&eacute;lev&eacute;e au d&eacute;but de chaque p&eacute;riode de facturation</li>
              <li>Vous pouvez passer &agrave; un plan sup&eacute;rieur, inf&eacute;rieur ou r&eacute;silier &agrave; tout moment</li>
              <li>Les r&eacute;trogradations prennent effet &agrave; la fin de la p&eacute;riode de facturation en cours</li>
              <li>Aucun remboursement pour les mois entam&eacute;s</li>
              <li>Nous nous r&eacute;servons le droit de modifier les tarifs avec un pr&eacute;avis de 30 jours</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">4. Traitement des paiements</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Les paiements sont trait&eacute;s par Stripe. En souscrivant &agrave; un plan payant, vous
              acceptez les <a href="https://stripe.com/legal" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Conditions d&apos;utilisation</a> de Stripe.
              Nous ne stockons pas vos informations de carte bancaire.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Les paiements des h&ocirc;tes effectu&eacute;s via le widget de r&eacute;servation sont conclus entre
              le gestionnaire de l&apos;h&eacute;bergement et l&apos;h&ocirc;te. Bedly agit en tant que fournisseur
              technologique, et non en tant qu&apos;interm&eacute;diaire de paiement. Les frais de
              traitement standard de Stripe s&apos;appliquent.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Les paiements des h&ocirc;tes sont d&eacute;bit&eacute;s directement sur le compte Stripe
              connect&eacute; du gestionnaire de l&apos;h&eacute;bergement via Stripe Connect. Bedly ne
              d&eacute;tient, ne conserve, ni ne transf&egrave;re &agrave; aucun moment les fonds des
              h&ocirc;tes. Le gestionnaire de l&apos;h&eacute;bergement est le marchand officiel
              (merchant of record) pour chaque r&eacute;servation et est responsable des remboursements,
              des r&eacute;trofacturations, des litiges, des taxes applicables (TVA et autres) et de la
              conformit&eacute; aux r&eacute;glementations relatives aux paiements dans sa juridiction.
              Les frais de traitement Stripe sont pr&eacute;lev&eacute;s par Stripe sur chaque paiement
              et ne sont pas per&ccedil;us par Bedly.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">5. Vos responsabilit&eacute;s</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">En tant que gestionnaire d&apos;h&eacute;bergement utilisant Bedly, vous &ecirc;tes responsable de :</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>L&apos;exactitude des informations sur votre h&eacute;bergement, des tarifs et des disponibilit&eacute;s</li>
              <li>La conformit&eacute; aux lois et r&eacute;glementations locales en mati&egrave;re d&apos;h&eacute;bergement</li>
              <li>Le traitement des donn&eacute;es des h&ocirc;tes conform&eacute;ment au RGPD (vous &ecirc;tes le responsable du traitement ; nous sommes le sous-traitant)</li>
              <li>La d&eacute;claration des donn&eacute;es des h&ocirc;tes aux autorit&eacute;s locales le cas &eacute;ch&eacute;ant</li>
              <li>La collecte et le versement des taxes de s&eacute;jour applicables</li>
              <li>La garantie que votre h&eacute;bergement r&eacute;pond aux normes de sant&eacute; et de s&eacute;curit&eacute;</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">6. Fonctionnalit&eacute;s IA</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Les contenus g&eacute;n&eacute;r&eacute;s par l&apos;IA sont fournis en l&apos;&eacute;tat et doivent &ecirc;tre v&eacute;rifi&eacute;s avant envoi</li>
              <li>Nous ne garantissons pas l&apos;exactitude des contenus g&eacute;n&eacute;r&eacute;s par l&apos;IA</li>
              <li>Les fonctionnalit&eacute;s IA peuvent &ecirc;tre mises &agrave; jour ou modifi&eacute;es sans pr&eacute;avis</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">7. Propri&eacute;t&eacute; des donn&eacute;es</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Vos donn&eacute;es vous appartiennent.</strong> Vous conservez tous les droits sur les informations de votre h&eacute;bergement, les donn&eacute;es des h&ocirc;tes, les r&eacute;servations et les contenus</li>
              <li>Nous ne vendons pas vos donn&eacute;es et ne les utilisons pas &agrave; des fins publicitaires</li>
              <li>Vous pouvez exporter vos donn&eacute;es &agrave; tout moment (export CSV disponible)</li>
              <li>En cas de suppression du compte, nous supprimons vos donn&eacute;es dans un d&eacute;lai de 30 jours (sauf obligation l&eacute;gale de conservation)</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">8. Utilisation acceptable</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">Il est interdit de :</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Utiliser le Service &agrave; des fins ill&eacute;gales</li>
              <li>T&eacute;l&eacute;charger du contenu malveillant ou exploiter des failles de s&eacute;curit&eacute;</li>
              <li>Revendre ou redistribuer le Service sans autorisation</li>
              <li>Cr&eacute;er de fausses r&eacute;servations ou manipuler les tarifs/disponibilit&eacute;s</li>
              <li>Utiliser les fonctionnalit&eacute;s IA pour g&eacute;n&eacute;rer du contenu nuisible ou trompeur</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">9. Disponibilit&eacute; du Service</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Nous visons une disponibilit&eacute; de 99,9 % sans toutefois la garantir</li>
              <li>Nous pouvons effectuer des maintenances avec un pr&eacute;avis raisonnable</li>
              <li>Nous ne sommes pas responsables des interruptions caus&eacute;es par des services tiers</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">10. Limitation de responsabilit&eacute;</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Bedly est fourni &laquo;&nbsp;en l&apos;&eacute;tat&nbsp;&raquo; sans garantie d&apos;aucune sorte</li>
              <li>Nous ne sommes pas responsables des r&eacute;servations perdues, du manque &agrave; gagner ou de la perte de donn&eacute;es r&eacute;sultant d&apos;interruptions</li>
              <li>Notre responsabilit&eacute; totale est limit&eacute;e au montant que vous nous avez vers&eacute; au cours des 12 mois pr&eacute;c&eacute;dant la r&eacute;clamation</li>
              <li>Nous ne sommes pas responsables des dommages indirects, accessoires ou cons&eacute;cutifs</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">11. R&eacute;siliation</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Vous pouvez supprimer votre compte &agrave; tout moment depuis les Param&egrave;tres</li>
              <li>Nous pouvons suspendre ou r&eacute;silier les comptes qui enfreignent les pr&eacute;sentes Conditions</li>
              <li>En cas de r&eacute;siliation, vos donn&eacute;es seront supprim&eacute;es dans un d&eacute;lai de 30 jours</li>
              <li>Vous pouvez demander un export de vos donn&eacute;es avant la suppression du compte</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">12. Modifications des Conditions</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Nous pouvons mettre &agrave; jour les pr&eacute;sentes Conditions p&eacute;riodiquement. Nous vous
              informerons de tout changement important au moins 30 jours &agrave; l&apos;avance par e-mail.
              L&apos;utilisation continue du Service apr&egrave;s les modifications vaut acceptation.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">13. Droit applicable</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Les pr&eacute;sentes Conditions sont r&eacute;gies par le droit suisse. Tout litige sera
              soumis aux tribunaux comp&eacute;tents du si&egrave;ge de Bedly en Suisse. Pour les
              consommateurs de l&apos;UE, les dispositions imp&eacute;ratives de protection des
              consommateurs de votre pays de r&eacute;sidence s&apos;appliquent.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">14. Contact</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Pour toute question concernant les pr&eacute;sentes Conditions : <strong className="text-foreground">legal@bedly.io</strong>
            </p>
          </section>
        </article>
      </main>
      <MarketingFooter locale="fr" />
    </div>
  );
}
