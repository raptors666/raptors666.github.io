# SupportBot

Service en ligne qui permet à une entreprise de créer un chatbot de support, de lui donner ses documents et de l'installer sur son site avec une ligne de code. Le chatbot répond uniquement à partir de ces contenus. Quand il ne sait pas, il le dit et propose de laisser ses coordonnées.

Next.js 16, Tailwind 4, Supabase (Postgres, Auth, Storage), Stripe Billing, API Claude.

## Mettre en ligne

GitHub Pages ne peut pas héberger cette application : il faut un serveur, ici Vercel.

1. **Supabase.** Créez un projet réservé à SupportBot, de préférence dans l'Union européenne, puis installez la base :
   ```bash
   npx supabase link --project-ref <référence>
   npx supabase db push
   ```
   Dans **Authentication** :
   - *URL Configuration* : Site URL = l'adresse du site, et ajoutez `https://votre-domaine/**` aux adresses de redirection.
   - *Email Templates* : copiez `supabase/templates/confirmation.html` (Confirm signup) et `recovery.html` (Reset password). Les liens par défaut ne fonctionnent pas avec cette application.
   - *SMTP* : branchez un vrai service d'envoi. Celui fourni par Supabase est limité à quelques e-mails par heure.
   - *Rate Limits* : augmentez les limites de connexion. Les connexions passent par le serveur et partagent donc ses adresses IP.
2. **Vercel.** Importez le dépôt avec `supportbot` comme **Root Directory**, puis recopiez les variables de `.env.example`.
3. **Stripe.** Commencez avec une clé de test :
   ```bash
   STRIPE_SECRET_KEY=sk_test_... NEXT_PUBLIC_APP_URL=https://votre-domaine npm run stripe:setup
   ```
   Le script crée les deux tarifs, le portail client et le webhook. Il affiche `STRIPE_WEBHOOK_SECRET` une seule fois : ajoutez-le dans Vercel et redéployez. Recommencez avec la clé réelle pour encaisser.
4. **Mentions légales.** Remplissez les variables `LEGAL_*` et `CONTACT_EMAIL`. Les textes juridiques fournis sont une base à faire relire par un professionnel.
5. **Administrateur.** Après votre inscription, dans l'éditeur SQL de Supabase :
   ```sql
   insert into admins (user_id) select id from auth.users where email = 'vous@exemple.fr';
   ```
   L'espace est à l'adresse `/admin`. Il répond 404 à tous les autres comptes.

### Coût de l'IA

Chaque réponse est facturée par Anthropic. Le modèle par défaut, `claude-opus-5-6`, coûte 4 $ par million de jetons lus et 20 $ par million écrits. Avec une base de connaissances fournie, un client Pro qui utilise ses 2 000 messages peut coûter plus que ses 19,99 €. `ANTHROPIC_MODEL=claude-haiku-5-5` (0,10 $ et 0,50 $) est environ 40 fois moins cher. Comparez les réponses des deux avec vos propres contenus avant d'ouvrir les ventes. L'administration affiche les jetons consommés sur 30 jours.

`claude-opus-5-6` impose aussi une conservation des données de 30 jours chez Anthropic.

## Travailler en local

Node 22 et Docker sont nécessaires.

```bash
npm install
npx supabase start          # base, comptes et boîte mail de test (http://127.0.0.1:54324)
cp .env.example .env.local  # puis recopier les clés affichées par « npx supabase status »
npm run dev
```

Pour recevoir les événements Stripe : `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

## Tests

```bash
npm run lint && npm run typecheck
npm test                    # unités et base Supabase locale (isolation, quotas, concurrence)
```

Le parcours complet dans un navigateur utilise de fausses API Claude et Stripe. Il demande Playwright (`npm i -g playwright`) et un build :

```bash
npm run build
node tests/mock-apis.mjs &
ANTHROPIC_API_KEY=test ANTHROPIC_BASE_URL=http://127.0.0.1:4010 \
STRIPE_SECRET_KEY=sk_test_x STRIPE_WEBHOOK_SECRET=whsec_test STRIPE_API_BASE=http://127.0.0.1:4010 npm start &
node tests/e2e.cjs
```

## Organisation

| Dossier | Contenu |
|---|---|
| `app/(site)`, `app/(auth)` | Vitrine, pages légales, connexion |
| `app/app`, `app/admin` | Tableau de bord client, administration |
| `app/embed/[key]`, `app/api/widget`, `public/widget.js` | Chatbot installé chez les clients |
| `app/actions` | Écritures du tableau de bord |
| `lib` | IA, Stripe, connaissances, formules, statistiques |
| `supabase/migrations` | Tables, règles d'accès, quotas |

### Sécurité

- Chaque table est protégée par des règles d'accès Postgres : un compte ne lit et ne modifie que ses lignes. Les quotas, abonnements et messages ne sont modifiables que par le serveur.
- Toutes les clés restent sur le serveur. Le navigateur ne parle jamais directement à Supabase, sauf pour envoyer un PDF par une adresse à usage unique.
- Le quota est réservé en une seule opération dans la base avant chaque appel à l'IA, et rendu si l'appel échoue.
- Les webhooks Stripe sont vérifiés par signature, puis l'état de l'abonnement est relu chez Stripe.
- Le visiteur donne son accord avant le premier message et peut effacer sa conversation. Les conversations anciennes sont purgées chaque nuit. Un compte peut être exporté et supprimé.

Les formules et leurs limites sont définies à deux endroits à garder identiques : `lib/plans.ts` et la migration SQL.

## Suite possible

- Équipes : plusieurs utilisateurs par entreprise, avec des rôles.
- E-mail à l'entreprise quand un visiteur demande un humain.
- Réponse d'un humain directement dans la conversation.
- Canaux WhatsApp et e-mail.
- Import d'un site web dans la base de connaissances.
