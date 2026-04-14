import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";

export const metadata = { title: "Politique de cookies — Bedly" };

export default function CookiePolicyPageFR() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav locale="fr" />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <article className="space-y-8">
          <header>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Politique de cookies</h1>
            <p className="text-sm text-muted-foreground mt-2">Derni&egrave;re mise &agrave; jour : 13 avril 2026</p>
          </header>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">1. Que sont les cookies</h2>
            <p>
              Les cookies sont de petits fichiers texte plac&eacute;s sur votre appareil par les sites web que vous visitez. Ils sont largement utilis&eacute;s pour faire fonctionner les sites web efficacement, fournir des informations aux propri&eacute;taires de sites et am&eacute;liorer l&apos;exp&eacute;rience utilisateur.
            </p>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">2. Comment nous utilisons les cookies</h2>
            <p>Bedly utilise les types de cookies suivants :</p>

            <h3 className="text-base font-semibold text-foreground mt-4">Cookies essentiels (toujours actifs)</h3>
            <p>Ces cookies sont n&eacute;cessaires au fonctionnement du site web. Ils ne peuvent pas &ecirc;tre d&eacute;sactiv&eacute;s.</p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Session d&apos;authentification</strong> &mdash; G&eacute;r&eacute;e par Supabase Auth. Vous maintient connect&eacute; &agrave; votre tableau de bord. Expire &agrave; la d&eacute;connexion ou apr&egrave;s 7 jours d&apos;inactivit&eacute;.</li>
              <li><strong>Consentement aux cookies</strong> &mdash; Enregistre votre pr&eacute;f&eacute;rence de cookies. Expire apr&egrave;s 365 jours.</li>
              <li><strong>Protection CSRF</strong> &mdash; Emp&ecirc;che les attaques de type cross-site request forgery. Bas&eacute; sur la session.</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground mt-4">Cookies fonctionnels</h3>
            <p>Ces cookies permettent des fonctionnalit&eacute;s am&eacute;lior&eacute;es et la personnalisation.</p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Pr&eacute;f&eacute;rence de langue</strong> &mdash; Enregistre votre langue s&eacute;lectionn&eacute;e (EN, IT, DE, FR). Expire apr&egrave;s 365 jours.</li>
              <li><strong>D&eacute;tection du pays</strong> &mdash; Enregistre votre pays d&eacute;tect&eacute; pour les tarifs g&eacute;ographiques (CHF/EUR). D&eacute;fini via l&apos;en-t&ecirc;te Vercel. Expire apr&egrave;s 24 heures.</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground mt-4">Cookies analytiques (optionnels)</h3>
            <p>Ces cookies nous aident &agrave; comprendre comment les visiteurs utilisent notre site web. Ils ne sont d&eacute;finis que si vous acceptez les cookies non essentiels.</p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Sentry</strong> &mdash; Surveillance des erreurs. Enregistre les erreurs techniques pour nous aider &agrave; corriger les bugs. Aucune donn&eacute;e personnelle n&apos;est collect&eacute;e. Bas&eacute; sur la session.</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground mt-4">Cookies que nous n&apos;utilisons PAS</h3>
            <ul className="list-disc list-inside space-y-1">
              <li>Aucun cookie publicitaire ou de suivi</li>
              <li>Pas de Google Analytics</li>
              <li>Pas de Facebook Pixel</li>
              <li>Aucun cookie marketing tiers</li>
            </ul>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">3. Cookies tiers</h2>
            <p>Lorsque vous utilisez certaines fonctionnalit&eacute;s, des services tiers peuvent d&eacute;finir leurs propres cookies :</p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Stripe</strong> &mdash; Traitement des paiements. D&eacute;finit des cookies lors du paiement pour la pr&eacute;vention de la fraude et la s&eacute;curit&eacute; des paiements. Voir la <a href="https://stripe.com/privacy" className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">Politique de confidentialit&eacute; de Stripe</a>.</li>
              <li><strong>Supabase</strong> &mdash; Authentification et base de donn&eacute;es. D&eacute;finit des cookies de session pour l&apos;authentification. Voir la <a href="https://supabase.com/privacy" className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">Politique de confidentialit&eacute; de Supabase</a>.</li>
            </ul>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">4. G&eacute;rer les cookies</h2>
            <p>
              Vous pouvez g&eacute;rer vos pr&eacute;f&eacute;rences de cookies &agrave; tout moment via la banni&egrave;re de cookies qui s&apos;affiche lors de votre premi&egrave;re visite sur notre site. Vous pouvez &eacute;galement contr&ocirc;ler les cookies via les param&egrave;tres de votre navigateur :
            </p>
            <ul className="list-disc list-inside space-y-1">
              <li><strong>Chrome :</strong> Param&egrave;tres &rarr; Confidentialit&eacute; et s&eacute;curit&eacute; &rarr; Cookies</li>
              <li><strong>Firefox :</strong> Param&egrave;tres &rarr; Vie priv&eacute;e et s&eacute;curit&eacute; &rarr; Cookies</li>
              <li><strong>Safari :</strong> Pr&eacute;f&eacute;rences &rarr; Confidentialit&eacute; &rarr; G&eacute;rer les donn&eacute;es de sites web</li>
              <li><strong>Edge :</strong> Param&egrave;tres &rarr; Confidentialit&eacute; &rarr; Cookies</li>
            </ul>
            <p>
              Veuillez noter que la d&eacute;sactivation des cookies essentiels peut vous emp&ecirc;cher d&apos;utiliser certaines fonctionnalit&eacute;s de Bedly, comme la connexion &agrave; votre tableau de bord.
            </p>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">5. Stockage des donn&eacute;es</h2>
            <p>
              Toutes les donn&eacute;es de cookies sont trait&eacute;es dans l&apos;Union Europ&eacute;enne (Francfort, Allemagne). Nous respectons le R&egrave;glement G&eacute;n&eacute;ral sur la Protection des Donn&eacute;es de l&apos;UE (RGPD) et la Loi F&eacute;d&eacute;rale Suisse sur la Protection des Donn&eacute;es (nLPD).
            </p>
          </section>

          <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            <h2 className="text-xl font-bold text-foreground">6. Contact</h2>
            <p>
              Si vous avez des questions concernant notre utilisation des cookies, contactez-nous &agrave; l&apos;adresse{" "}
              <a href="mailto:privacy@bedly.io" className="text-primary hover:underline">privacy@bedly.io</a>.
            </p>
          </section>
        </article>
      </main>
      <MarketingFooter locale="fr" />
    </div>
  );
}
