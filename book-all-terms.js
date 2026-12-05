'use strict';
// Book All terms pages (2026-12-05): guest terms (/book-all/terms), refund policy (/book-all/refunds) and the partner
// agreement (/book-all/partners), English and French (/fr/...). Draft approved by Dayton Dec 5 with his three choices
// (price match, chargebacks only when the guest really didn't get the experience, business-cancelled stop = full refund
// and no commission). Source: drafts/book-all/terms-2026-12-05/book-all-terms-draft.md.
// HIDDEN with the rest of Book All: the routes only answer when TRIP_BOOK_ALL, BOOK_ALL_PORTAL or BOOK_ALL_LIVE is on.
// Still to confirm before launch: Consumer Protection BC (our role: "we take payment on each business's behalf") and the
// accountant (whether prices include tax). Neither is promised below.

const SITES = {
  okanagan: { brand: 'Okanagan Roam', email: 'info@okanaganroam.com', statement: 'OKANAGAN ROAM' },
  whistler: { brand: 'Whistler Roam', email: 'info@whistlerroam.com', statement: 'WHISTLER ROAM' },
};
const COMPANY = '1618843 B.C. Ltd., 260-22529 Lougheed Hwy, Maple Ridge, BC V2X 0T5';
const UPDATED = { en: 'December 5, 2026', fr: '5 décembre 2026' };
const PAGES = ['terms', 'refunds', 'partners'];

const enabled = () => ['TRIP_BOOK_ALL', 'BOOK_ALL_PORTAL', 'BOOK_ALL_LIVE'].some((k) => String(process.env[k] || '').trim().toLowerCase() === 'on');
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Each page: title, intro, then [heading, [paragraphs]]. {brand}, {email}, {statement}, {company} and {refunds} are filled in.
const TEXT = {
  en: {
    terms: { title: 'Book All: terms for guests', intro: 'Book All lets you book several local businesses in one checkout. Here is how it works, in plain English.', s: [
      ['Who you’re booking with', ['{brand} is run by {company}. We take your payment on each business’s behalf, and each business provides its own experience.']],
      ['What you pay', ['Prices are in Canadian dollars and are shown for each stop before you pay. Your card statement shows {statement}. We don’t add a booking fee.']],
      ['How the payment works', ['When you tap Pay & Book All, your card is held for the total, not charged. We then confirm every stop. Once they’re all confirmed, your card is charged once. If any stop can’t be confirmed, nothing is booked, the hold is released and you pay nothing.']],
      ['Your confirmation', ['You get one email with every stop, your booking code, any tickets (a QR code to show at the door), calendar links and a private link to see or cancel your booking. Keep that link private: anyone who has it can cancel.']],
      ['Cancelling', ['Each stop has its own free-cancellation time, shown before you pay. Cancel before it and you get a full refund for that stop. See the {refunds}.']],
      ['Splitting with friends', ['With Split with friends, each person holds their own share on their own card. The group has 24 hours to pay, or until 2 days before the trip if that’s sooner. If everyone pays in time, every share is charged and the day is booked. If not, every hold is released and nobody is charged.', 'Only the person who started the split can cancel. Refunds go back to each person’s card, split by what each person paid.']],
      ['Hotels and rental cars', ['Rooms and cars booked on the same screen are sold and charged by their provider (our hotel network or the car rental company), under that provider’s own terms and cancellation rules. They show as separate charges on your card.']],
      ['On the day', ['Arrive on time and follow the business’s own rules (age limits, waivers, dress, safety). If you don’t show up or arrive too late to take part, the stop isn’t refunded.']],
      ['If the business cancels', ['If a business cancels or can’t provide your stop (weather, closure or anything else), you get a full refund for that stop.']],
      ['Your information', ['We use your name, email and phone only for this booking, and share them only with the businesses you booked. Your email is used for your confirmation, a reminder, a morning-of note and one “How was it?” email, and it’s deleted from your booking the day after your visit.']],
      ['Problems', ['Write to {email} with your booking code. Please contact us before asking your bank for a chargeback: most problems are fixed faster that way.']],
      ['Responsibility', ['Each business is responsible for the experience it provides. To the extent the law allows, our responsibility is limited to the amount you paid us for the stop concerned. Nothing here takes away your rights under BC consumer law.']],
      ['Law', ['These terms are governed by the laws of British Columbia and the laws of Canada that apply there.']],
    ] },
    refunds: { title: 'Book All: refund policy', intro: 'Every stop has its own cancellation rule. You see it before you pay, and it’s repeated in your confirmation email.', s: [
      ['The rule for each stop', ['“Free to cancel up to 24 hours / 48 hours / 72 hours / 7 days before”, or “Not refundable”.']],
      ['What “before” means', ['Before the start of your visit day, midnight Pacific time. Example: “48 hours before” for a Saturday visit means until midnight at the start of Thursday.']],
      ['Inside the free time', ['Cancel with your private link. Every stop still inside its free time is cancelled and refunded in full right away. To cancel only one stop, write to {email} with your booking code.']],
      ['After the free time, or a no-show', ['No refund, unless the business agrees to one.']],
      ['If the business cancels', ['Full refund for that stop.']],
      ['Where the money goes', ['Back to the card you paid with. When friends split the payment, each person gets their part back on their own card, in proportion to what they paid. Banks usually show it within 5 to 10 business days.']],
      ['Hotels and rental cars', ['The provider’s own cancellation rules apply. Cancel hotels from your booking page, inside their free-cancellation time.']],
    ] },
    partners: { title: 'Book All: partner agreement', intro: 'This is the full version of “The deal” on the Get bookings screen. Joining is optional: being listed on {brand} stays free whether or not you join.', s: [
      ['1. What this is', ['You let visitors book what you list on Get bookings through Book All on {brand}.']],
      ['2. Two ways to work with us', ['We take the payment: we keep 15% of what the guest paid for your stop. Card fees come out of our share. No monthly fee, nothing up front.', 'Your own booking system (FareHarbor, Checkfront, Xola and others): the booking and payment go through your system, and you pay us 10% of each booking that came from us. We send you a monthly statement of what’s owed.']],
      ['3. Getting paid', ['When we take the payment, each week we pay you the rest for visits that already happened, with a statement email. We pay through Wise. We never ask for bank numbers on our site: Wise asks you directly.']],
      ['4. Your prices and availability', ['You set your prices, days, times, group sizes and closed dates on Get bookings, and you keep them current. Your Book All price is never higher than the price on your own website for the same thing. You honour every booking we confirm to you.']],
      ['5. Cancellations and refunds', ['Your own cancellation time applies. If a guest cancels inside it, we refund them and nothing is owed either way. If you cancel a booking (weather, closure or anything else), the guest gets a full refund and we charge no commission on it. After your cancellation time, the booking stands and you’re paid as usual.']],
      ['6. Chargebacks', ['If a guest disputes a charge, we answer the bank using the booking and the ticket scan. If the guest really didn’t get the experience, that amount comes back from your next payout. If they did, you owe nothing.']],
      ['7. Taxes', ['You’re responsible for the taxes on what you sell. Our commission is our income.']],
      ['8. Fair listing', ['Joining never moves you up in our guides, picks or trip suggestions, and not joining never moves you down.']],
      ['9. Guest information', ['You get each guest’s name and contact details only for their booking. Use them for that booking only, never for marketing unless the guest agrees.']],
      ['10. Your experience, your responsibility', ['You’re responsible for the experience you provide, including safety, licences, insurance and any waivers. {brand} is responsible for the booking and the payment.']],
      ['11. Pausing or leaving', ['You can pause bookings or leave any time on Get bookings. Bookings already made before then still stand. We may pause your bookings if guests report repeated problems, and we’ll tell you why.']],
      ['12. Changes and law', ['If we change this agreement, we’ll email you at least 30 days before, and you can leave instead. BC law applies.']],
    ] },
    refundsLink: 'refund policy', updated: 'Last updated', contact: 'Questions?', back: 'Back to {brand}',
  },
  fr: {
    terms: { title: 'Tout réserver : conditions pour les visiteurs', intro: 'Tout réserver vous permet de réserver plusieurs entreprises locales en un seul paiement. Voici comment ça fonctionne, en termes simples.', s: [
      ['Avec qui vous réservez', ['{brand} est exploité par {company}. Nous encaissons votre paiement au nom de chaque entreprise, et chaque entreprise offre sa propre expérience.']],
      ['Ce que vous payez', ['Les prix sont en dollars canadiens et sont affichés pour chaque arrêt avant de payer. Votre relevé de carte indique {statement}. Nous n’ajoutons aucuns frais de réservation.']],
      ['Comment fonctionne le paiement', ['Quand vous touchez Payer et tout réserver, un montant est retenu sur votre carte pour le total, sans être prélevé. Nous confirmons ensuite chaque arrêt. Une fois tous confirmés, votre carte est débitée une seule fois. Si un arrêt ne peut pas être confirmé, rien n’est réservé, la retenue est libérée et vous ne payez rien.']],
      ['Votre confirmation', ['Vous recevez un seul courriel avec chaque arrêt, votre code de réservation, vos billets s’il y a lieu (un code QR à montrer à l’entrée), des liens d’agenda et un lien privé pour voir ou annuler votre réservation. Gardez ce lien pour vous : toute personne qui l’a peut annuler.']],
      ['Annuler', ['Chaque arrêt a son propre délai d’annulation gratuite, affiché avant de payer. Annulez avant ce délai et vous êtes remboursé en entier pour cet arrêt. Voir la {refunds}.']],
      ['Partager avec des amis', ['Avec Partager avec des amis, chaque personne retient sa propre part sur sa propre carte. Le groupe a 24 heures pour payer, ou jusqu’à 2 jours avant le voyage si c’est plus tôt. Si tout le monde paie à temps, chaque part est débitée et la journée est réservée. Sinon, chaque retenue est libérée et personne ne paie.', 'Seule la personne qui a lancé le partage peut annuler. Les remboursements retournent sur la carte de chacun, selon ce que chacun a payé.']],
      ['Hôtels et voitures de location', ['Les chambres et les voitures réservées sur le même écran sont vendues et facturées par leur fournisseur (notre réseau hôtelier ou l’entreprise de location), selon ses propres conditions et règles d’annulation. Elles apparaissent comme des frais séparés sur votre carte.']],
      ['Le jour même', ['Arrivez à l’heure et suivez les règles de l’entreprise (âge, décharges, tenue, sécurité). Si vous ne vous présentez pas ou arrivez trop tard pour participer, l’arrêt n’est pas remboursé.']],
      ['Si l’entreprise annule', ['Si une entreprise annule ou ne peut pas offrir votre arrêt (météo, fermeture ou autre raison), vous êtes remboursé en entier pour cet arrêt.']],
      ['Vos renseignements', ['Nous utilisons votre nom, votre courriel et votre téléphone seulement pour cette réservation, et les partageons seulement avec les entreprises réservées. Votre courriel sert à votre confirmation, à un rappel, à une note le matin même et à un courriel « Comment était-ce? », et il est retiré de votre réservation le lendemain de votre visite.']],
      ['Un problème?', ['Écrivez à {email} avec votre code de réservation. Communiquez avec nous avant de demander une rétrofacturation à votre banque : la plupart des problèmes se règlent plus vite ainsi.']],
      ['Responsabilité', ['Chaque entreprise est responsable de l’expérience qu’elle offre. Dans la mesure permise par la loi, notre responsabilité se limite au montant que vous nous avez payé pour l’arrêt concerné. Rien ici ne retire vos droits selon les lois de la C.-B. sur la protection du consommateur.']],
      ['Loi applicable', ['Ces conditions sont régies par les lois de la Colombie-Britannique et les lois du Canada qui s’y appliquent.']],
    ] },
    refunds: { title: 'Tout réserver : politique de remboursement', intro: 'Chaque arrêt a sa propre règle d’annulation. Vous la voyez avant de payer, et elle est répétée dans votre courriel de confirmation.', s: [
      ['La règle de chaque arrêt', ['« Annulation gratuite jusqu’à 24 heures / 48 heures / 72 heures / 7 jours avant », ou « Non remboursable ».']],
      ['Ce que veut dire « avant »', ['Avant le début de votre journée de visite, minuit, heure du Pacifique. Exemple : « 48 heures avant » pour une visite le samedi veut dire jusqu’à minuit au début du jeudi.']],
      ['Pendant le délai gratuit', ['Annulez avec votre lien privé. Chaque arrêt encore dans son délai gratuit est annulé et remboursé en entier tout de suite. Pour annuler un seul arrêt, écrivez à {email} avec votre code de réservation.']],
      ['Après le délai, ou en cas d’absence', ['Aucun remboursement, sauf si l’entreprise l’accepte.']],
      ['Si l’entreprise annule', ['Remboursement complet pour cet arrêt.']],
      ['Où va l’argent', ['Sur la carte utilisée pour payer. Quand des amis partagent le paiement, chacun récupère sa part sur sa propre carte, selon ce qu’il a payé. Les banques l’affichent en général d’ici 5 à 10 jours ouvrables.']],
      ['Hôtels et voitures de location', ['Les règles d’annulation du fournisseur s’appliquent. Annulez les hôtels à partir de votre page de réservation, pendant leur délai d’annulation gratuite.']],
    ] },
    partners: { title: 'Tout réserver : entente de partenariat', intro: 'Voici la version complète de « L’entente » à l’écran Recevoir des réservations. Participer est facultatif : votre fiche sur {brand} reste gratuite, que vous participiez ou non.', s: [
      ['1. De quoi il s’agit', ['Vous permettez aux visiteurs de réserver ce que vous inscrivez à l’écran Recevoir des réservations par Tout réserver sur {brand}.']],
      ['2. Deux façons de travailler avec nous', ['Nous encaissons le paiement : nous gardons 15 % de ce que le visiteur a payé pour votre arrêt. Les frais de carte sont à notre charge. Aucuns frais mensuels, rien à l’avance.', 'Votre propre système de réservation (FareHarbor, Checkfront, Xola et autres) : la réservation et le paiement passent par votre système, et vous nous versez 10 % de chaque réservation venue de nous. Nous vous envoyons un relevé mensuel de ce qui est dû.']],
      ['3. Recevoir vos paiements', ['Quand nous encaissons le paiement, chaque semaine nous vous versons le reste pour les visites déjà faites, avec un courriel de relevé. Nous payons par Wise. Nous ne demandons jamais de numéros bancaires sur notre site : Wise vous les demande directement.']],
      ['4. Vos prix et vos disponibilités', ['Vous fixez vos prix, jours, heures, tailles de groupe et jours fermés à l’écran Recevoir des réservations, et vous les tenez à jour. Votre prix sur Tout réserver n’est jamais plus élevé que le prix sur votre propre site pour la même chose. Vous honorez chaque réservation que nous vous confirmons.']],
      ['5. Annulations et remboursements', ['Votre propre délai d’annulation s’applique. Si un visiteur annule pendant ce délai, nous le remboursons et rien n’est dû de part et d’autre. Si vous annulez une réservation (météo, fermeture ou autre raison), le visiteur est remboursé en entier et nous ne prenons aucune commission. Après votre délai d’annulation, la réservation est maintenue et vous êtes payé comme d’habitude.']],
      ['6. Rétrofacturations', ['Si un visiteur conteste un paiement, nous répondons à la banque avec la réservation et le scan du billet. Si le visiteur n’a vraiment pas eu l’expérience, ce montant est retenu sur votre prochain versement. S’il l’a eue, vous ne devez rien.']],
      ['7. Taxes', ['Vous êtes responsable des taxes sur ce que vous vendez. Notre commission est notre revenu.']],
      ['8. Équité', ['Participer ne vous fait jamais monter dans nos guides, nos choix ou nos suggestions de voyage, et ne pas participer ne vous fait jamais descendre.']],
      ['9. Renseignements des visiteurs', ['Vous recevez le nom et les coordonnées de chaque visiteur seulement pour sa réservation. Utilisez-les pour cette réservation seulement, jamais pour du marketing sans l’accord du visiteur.']],
      ['10. Votre expérience, votre responsabilité', ['Vous êtes responsable de l’expérience que vous offrez, y compris la sécurité, les permis, les assurances et les décharges. {brand} est responsable de la réservation et du paiement.']],
      ['11. Pause ou départ', ['Vous pouvez suspendre les réservations ou quitter en tout temps à l’écran Recevoir des réservations. Les réservations déjà faites restent valides. Nous pouvons suspendre vos réservations si des visiteurs signalent des problèmes répétés, et nous vous dirons pourquoi.']],
      ['12. Changements et loi applicable', ['Si nous modifions cette entente, nous vous écrirons au moins 30 jours avant, et vous pourrez quitter. Les lois de la C.-B. s’appliquent.']],
    ] },
    refundsLink: 'politique de remboursement', updated: 'Dernière mise à jour', contact: 'Des questions?', back: 'Retour à {brand}',
  },
};

// /book-all/terms, /fr/book-all/refunds ... -> { page, fr } or null.
function match(pathname) {
  const m = /^(\/fr)?\/book-all\/(terms|refunds|partners)\/?$/.exec(String(pathname || ''));
  return m ? { page: m[2], fr: !!m[1] } : null;
}
function url(page, fr = false) { return `${fr ? '/fr' : ''}/book-all/${page}`; }

function render(page, { fr = false, site = 'okanagan' } = {}) {
  if (!PAGES.includes(page)) return '';
  const S = SITES[site] || SITES.okanagan; const L = TEXT[fr ? 'fr' : 'en']; const P = L[page]; const lang = fr ? 'fr' : 'en';
  const fill = (t) => esc(t).replace(/\{brand\}/g, esc(S.brand)).replace(/\{email\}/g, `<a href="mailto:${esc(S.email)}">${esc(S.email)}</a>`)
    .replace(/\{statement\}/g, esc(S.statement)).replace(/\{company\}/g, esc(COMPANY)).replace(/\{refunds\}/g, `<a href="${url('refunds', fr)}">${esc(L.refundsLink)}</a>`);
  const body = P.s.map(([h, ps]) => `<h2>${esc(h)}</h2>${ps.map((p) => `<p>${fill(p)}</p>`).join('')}`).join('\n');
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(P.title)} · ${esc(S.brand)}</title><style>
body{margin:0;font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif;color:#1b303c;background:#f7f4ec}main{max-width:640px;margin:0 auto;padding:20px 16px 48px}
h1{font-size:1.5rem;line-height:1.25;margin:0 0 8px}h2{font-size:1.05rem;margin:22px 0 4px}p{margin:0 0 8px}.lead{color:#5b6b73}a{color:#1b303c;font-weight:700}
.foot{margin-top:28px;padding-top:12px;border-top:1px solid #e4dfd2;font-size:.9rem;color:#5b6b73}
</style></head><body><main><h1>${esc(P.title)}</h1><p class="lead">${fill(P.intro)}</p>
${body}
<p class="foot">${esc(L.updated)}: ${esc(UPDATED[lang])}. ${esc(L.contact)} ${fill('{email}')}<br><a href="${fr ? '/fr' : ''}/">${esc(L.back.replace('{brand}', S.brand))}</a></p>
</main></body></html>`;
}

module.exports = { enabled, match, url, render, TEXT, PAGES, SITES, COMPANY };
