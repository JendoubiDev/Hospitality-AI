import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";

export const metadata = { title: "Politique de confidentialit\u00e9 — Bedly" };

export default function PrivacyPageFR() {
  return (
    <div className="min-h-screen bg-background">
      <MarketingNav locale="fr" />
      <main className="mx-auto max-w-3xl px-6 py-12">
        <article className="space-y-8">
          <header>
            <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Politique de confidentialit&eacute;</h1>
            <p className="text-sm text-muted-foreground mt-2">Derni&egrave;re mise &agrave; jour : 10 avril 2026</p>
          </header>

          <p className="text-base text-muted-foreground leading-relaxed">
            Bedly (&laquo;&nbsp;nous&nbsp;&raquo;, &laquo;&nbsp;notre&nbsp;&raquo;, &laquo;&nbsp;nos&nbsp;&raquo;) exploite la plateforme
            de gestion des r&eacute;servations Bedly (le &laquo;&nbsp;Service&nbsp;&raquo;). La pr&eacute;sente Politique
            de confidentialit&eacute; explique comment nous collectons, utilisons, divulguons et
            prot&eacute;geons vos donn&eacute;es personnelles lorsque vous utilisez notre Service,
            conform&eacute;ment au R&egrave;glement G&eacute;n&eacute;ral sur la Protection des Donn&eacute;es de l&apos;UE
            (RGPD), &agrave; la Loi F&eacute;d&eacute;rale Suisse sur la Protection des Donn&eacute;es (nLPD/DSG)
            et aux autres lois applicables en mati&egrave;re de protection des donn&eacute;es.
          </p>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">1. Responsable du traitement</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Bedly<br />
              Suisse<br />
              E-mail : privacy@bedly.io
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">2. Donn&eacute;es que nous collectons</h2>

            <h3 className="text-base font-semibold text-foreground">2.1 Donn&eacute;es des gestionnaires d&apos;h&eacute;bergement (titulaires de compte)</h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Informations de compte :</strong> Nom, adresse e-mail, mot de passe (hach&eacute;), num&eacute;ro de t&eacute;l&eacute;phone</li>
              <li><strong className="text-foreground">Informations sur l&apos;h&eacute;bergement :</strong> Nom de l&apos;h&eacute;bergement, adresse, description, photos, param&egrave;tres</li>
              <li><strong className="text-foreground">Donn&eacute;es d&apos;utilisation :</strong> Horodatages de connexion, fonctionnalit&eacute;s utilis&eacute;es, pages visit&eacute;es</li>
              <li><strong className="text-foreground">Donn&eacute;es de paiement :</strong> Trait&eacute;es par Stripe &mdash; nous ne stockons pas les donn&eacute;es de carte bancaire</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground">2.2 Donn&eacute;es des h&ocirc;tes (trait&eacute;es pour le compte des gestionnaires)</h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Informations de r&eacute;servation :</strong> Nom, e-mail, t&eacute;l&eacute;phone, dates d&apos;arriv&eacute;e/d&eacute;part, r&eacute;f&eacute;rence de r&eacute;servation</li>
              <li><strong className="text-foreground">Documents d&apos;identit&eacute; :</strong> Photos de passeport/pi&egrave;ce d&apos;identit&eacute; t&eacute;l&eacute;vers&eacute;es par les h&ocirc;tes adultes via un lien personnel sign&eacute;. Stock&eacute;es chiffr&eacute;es dans un bucket priv&eacute; ; l&apos;acc&egrave;s est r&eacute;serv&eacute; &agrave; l&apos;h&ocirc;te (responsable du traitement). Conserv&eacute;es pendant 6 mois apr&egrave;s le d&eacute;part conform&eacute;ment &agrave; la loi italienne, puis automatiquement supprim&eacute;es.</li>
              <li><strong className="text-foreground">Communications :</strong> Messages &eacute;chang&eacute;s via la plateforme</li>
            </ul>

            <h3 className="text-base font-semibold text-foreground">2.3 Donn&eacute;es collect&eacute;es automatiquement</h3>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Adresse IP, type de navigateur, type d&apos;appareil</li>
              <li>Cookies et technologies similaires (voir notre <a href="/fr/cookies" className="text-primary hover:underline">Politique de cookies</a>)</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">3. Comment nous utilisons vos donn&eacute;es</h2>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Finalit&eacute;</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Base juridique (RGPD)</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b border-border"><td className="px-4 py-3">Fournir et maintenir le Service</td><td className="px-4 py-3">Ex&eacute;cution du contrat (Art. 6(1)(b))</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Traiter les r&eacute;servations et les paiements</td><td className="px-4 py-3">Ex&eacute;cution du contrat (Art. 6(1)(b))</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Envoyer des e-mails transactionnels</td><td className="px-4 py-3">Ex&eacute;cution du contrat (Art. 6(1)(b))</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Fonctionnalit&eacute;s IA (suggestions de messages, concierge)</td><td className="px-4 py-3">Int&eacute;r&ecirc;t l&eacute;gitime (Art. 6(1)(f))</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Am&eacute;liorer le Service et corriger les bugs</td><td className="px-4 py-3">Int&eacute;r&ecirc;t l&eacute;gitime (Art. 6(1)(f))</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Respecter les obligations l&eacute;gales (ex. documents fiscaux)</td><td className="px-4 py-3">Obligation l&eacute;gale (Art. 6(1)(c))</td></tr>
                  <tr><td className="px-4 py-3">Communications marketing (uniquement avec consentement)</td><td className="px-4 py-3">Consentement (Art. 6(1)(a))</td></tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">4. Traitement par intelligence artificielle</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">Notre Service utilise l&apos;IA pour :</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>G&eacute;n&eacute;rer des r&eacute;ponses sugg&eacute;r&eacute;es aux messages des h&ocirc;tes (Anthropic Claude)</li>
              <li>R&eacute;pondre aux questions des h&ocirc;tes via le concierge IA (Anthropic Claude)</li>
              <li>G&eacute;n&eacute;rer des descriptions d&apos;h&eacute;bergements et des traductions (Anthropic Claude)</li>
              <li>Extraire les champs de conformit&eacute; depuis les documents d&apos;identit&eacute; lors du check-in (Anthropic Claude Vision)</li>
              <li>Comparer le selfie de l&apos;h&ocirc;te avec la photo du document d&apos;identit&eacute; pour la v&eacute;rification de visu pr&eacute;vue par la loi &mdash; art. 109 TULPS italien (Didit face-compare + Anthropic Claude Vision)</li>
            </ul>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Le traitement par IA est effectu&eacute; c&ocirc;t&eacute; serveur. Les donn&eacute;es envoy&eacute;es aux
              fournisseurs d&apos;IA ne sont pas utilis&eacute;es pour entra&icirc;ner leurs mod&egrave;les. Nous avons
              conclu des Accords de Traitement des Donn&eacute;es avec Anthropic et Didit
              garantissant la conformit&eacute; au RGPD. Les photos de document
              d&apos;identit&eacute; et les selfies utilis&eacute;s pour la reconnaissance faciale sont trait&eacute;s
              dans la r&eacute;gion UE et supprim&eacute;s par le fournisseur d&apos;IA apr&egrave;s la
              r&eacute;ponse (Bedly les conserve uniquement aux fins d&apos;audit de conformit&eacute;, chiffr&eacute;s au repos).
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">5. Partage des donn&eacute;es</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">Nous partageons les donn&eacute;es personnelles uniquement avec :</p>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Destinataire</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Finalit&eacute;</th>
                    <th className="text-left font-semibold text-foreground px-4 py-3 border-b border-border">Localisation</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b border-border"><td className="px-4 py-3">Supabase</td><td className="px-4 py-3">Stockage des donn&eacute;es et authentification</td><td className="px-4 py-3">UE (AWS Francfort)</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Vercel</td><td className="px-4 py-3">H&eacute;bergement de l&apos;application</td><td className="px-4 py-3">UE/USA</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Stripe</td><td className="px-4 py-3">Traitement des paiements</td><td className="px-4 py-3">UE/USA</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Resend</td><td className="px-4 py-3">E-mails transactionnels</td><td className="px-4 py-3">USA</td></tr>
                  <tr className="border-b border-border"><td className="px-4 py-3">Anthropic</td><td className="px-4 py-3">Fonctionnalit&eacute;s IA (messagerie, concierge, extraction des donn&eacute;es des documents, reconnaissance faciale)</td><td className="px-4 py-3">USA</td></tr>
                  <tr><td className="px-4 py-3">Didit</td><td className="px-4 py-3">Reconnaissance faciale et d&eacute;tection liveness pour la v&eacute;rification d&apos;identit&eacute; au check-in (art. 109 TULPS)</td><td className="px-4 py-3">UE</td></tr>
                </tbody>
              </table>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Pour les sous-traitants bas&eacute;s aux USA, nous nous appuyons sur les Clauses
              Contractuelles Types (CCT) et/ou le Cadre de Protection des Donn&eacute;es UE-USA,
              le cas &eacute;ch&eacute;ant.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">6. Conservation des donn&eacute;es</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Donn&eacute;es de compte :</strong> Conserv&eacute;es tant que le compte est actif + 30 jours apr&egrave;s la suppression</li>
              <li><strong className="text-foreground">Donn&eacute;es de r&eacute;servation des h&ocirc;tes :</strong> Conserv&eacute;es conform&eacute;ment aux obligations fiscales (g&eacute;n&eacute;ralement 10 ans pour les documents financiers)</li>
              <li><strong className="text-foreground">Documents d&apos;identit&eacute; :</strong> Supprim&eacute;s automatiquement 6 mois apr&egrave;s le d&eacute;part (conform&eacute;ment &agrave; la loi italienne)</li>
              <li><strong className="text-foreground">Messages :</strong> Conserv&eacute;s tant que le compte est actif</li>
              <li><strong className="text-foreground">Comptes de d&eacute;monstration :</strong> Supprim&eacute;s automatiquement apr&egrave;s 24 heures</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">7. Vos droits</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">En vertu du RGPD et de la nLPD, vous avez le droit de :</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li><strong className="text-foreground">Acc&eacute;der</strong> &agrave; vos donn&eacute;es personnelles</li>
              <li><strong className="text-foreground">Rectifier</strong> les donn&eacute;es inexactes</li>
              <li><strong className="text-foreground">Supprimer</strong> vos donn&eacute;es (&laquo;&nbsp;droit &agrave; l&apos;oubli&nbsp;&raquo;)</li>
              <li><strong className="text-foreground">Limiter</strong> le traitement</li>
              <li><strong className="text-foreground">Porter</strong> vos donn&eacute;es vers un autre service</li>
              <li><strong className="text-foreground">Vous opposer</strong> au traitement fond&eacute; sur l&apos;int&eacute;r&ecirc;t l&eacute;gitime</li>
              <li><strong className="text-foreground">Retirer votre consentement</strong> &agrave; tout moment</li>
            </ul>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Pour exercer vos droits, &eacute;crivez-nous &agrave; <strong className="text-foreground">privacy@bedly.io</strong>. Nous r&eacute;pondrons dans un d&eacute;lai de 30 jours.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">8. S&eacute;curit&eacute; des donn&eacute;es</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Toutes les donn&eacute;es sont chiffr&eacute;es en transit (TLS 1.3) et au repos</li>
              <li>Les politiques de Row Level Security (RLS) isolent les donn&eacute;es entre les locataires</li>
              <li>Authentification via Supabase Auth avec cookies de session s&eacute;curis&eacute;s</li>
              <li>Limitation du d&eacute;bit (rate limiting) sur tous les points d&apos;acc&egrave;s API</li>
              <li>Validation des entr&eacute;es avec des sch&eacute;mas Zod</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">9. Transferts internationaux</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Certains de nos sous-traitants sont situ&eacute;s en dehors de la Suisse/UE. Nous
              assurons une protection ad&eacute;quate par le biais de Clauses Contractuelles Types,
              de d&eacute;cisions d&apos;ad&eacute;quation ou du Cadre de Protection des Donn&eacute;es UE-USA.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">10. Protection des donn&eacute;es des mineurs</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Notre Service ne s&apos;adresse pas aux personnes de moins de 16 ans. Nous ne collectons pas sciemment de donn&eacute;es de mineurs.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">11. Donn&eacute;es Google Business Profile</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Si vous connectez votre fiche Google Business Profile &agrave; Bedly,
              nous acc&eacute;dons aux avis des &eacute;tablissements que vous
              s&eacute;lectionnez express&eacute;ment, au moyen des API Google
              Business Profile et de la port&eacute;e (scope){" "}
              <code className="text-foreground">business.manage</code>, &agrave;
              seule fin de (a) afficher ces avis dans votre tableau de bord Bedly
              et (b) publier les r&eacute;ponses que vous r&eacute;digez ou
              approuvez. Nous ne modifions aucune autre donn&eacute;e du Business
              Profile et n&apos;acc&eacute;dons pas aux &eacute;tablissements que
              vous n&apos;avez pas connect&eacute;s. Les jetons d&apos;actualisation
              (refresh tokens) sont chiffr&eacute;s au repos et utilis&eacute;s
              uniquement pour la synchronisation des avis et les r&eacute;ponses
              que vous initiez. Ces donn&eacute;es utilisateur Google ne sont
              visibles que par vous, le propri&eacute;taire de l&apos;&eacute;tablissement
              authentifi&eacute; ; elles ne sont jamais vendues ni partag&eacute;es
              avec des tiers ; et l&apos;utilisation et le transfert par Bedly des
              informations re&ccedil;ues des API de Google sont conformes &agrave;
              la{" "}
              <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Google API Services User Data Policy</a>,
              y compris aux exigences Limited Use (utilisation limit&eacute;e). Vous
              pouvez r&eacute;voquer l&apos;acc&egrave;s &agrave; tout moment depuis
              Param&egrave;tres &rarr; Int&eacute;grations ou depuis les
              autorisations de votre compte Google.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">12. Modifications de la pr&eacute;sente politique</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Nous pouvons mettre &agrave; jour cette politique p&eacute;riodiquement. Nous vous informerons de tout changement important par e-mail ou par un avis dans le Service.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-foreground">13. Contact</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Pour toute question relative &agrave; la confidentialit&eacute; : <strong className="text-foreground">privacy@bedly.io</strong>
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">Vous avez &eacute;galement le droit de d&eacute;poser une r&eacute;clamation aupr&egrave;s d&apos;une autorit&eacute; de contr&ocirc;le :</p>
            <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
              <li>Suisse : <a href="https://www.edoeb.admin.ch" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">PFPDT</a></li>
              <li>France : <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">CNIL &mdash; Commission Nationale de l&apos;Informatique et des Libert&eacute;s</a></li>
            </ul>
          </section>
        </article>
      </main>
      <MarketingFooter locale="fr" />
    </div>
  );
}
