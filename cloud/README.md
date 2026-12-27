# Mon Cloud ☁️

Site de stockage de fichiers avec comptes : https://raptors666.github.io/cloud/

GitHub Pages affiche le site. Les comptes et les fichiers sont chez [Supabase](https://supabase.com), qui a une offre gratuite. **Les fichiers ne sont jamais dans ce dépôt GitHub**, qui est public.

## Installation (une seule fois)

1. **Créer le projet.** Inscris-toi sur https://supabase.com, puis **New project**. Choisis une région proche (Paris ou Francfort).
2. **Créer l'espace de stockage.** Menu **SQL Editor**, colle tout le contenu de [`setup.sql`](setup.sql), puis **Run**.
3. **Régler l'adresse du site.** **Authentication > URL Configuration** : mets `https://raptors666.github.io/cloud/` dans **Site URL** et dans **Redirect URLs**.
4. **Régler les inscriptions.** **Authentication > Sign In / Providers > Email** : désactive **Confirm email** (voir « E-mails » plus bas) et mets la longueur minimale du mot de passe à 8.
5. **Relier le site.** Dans les réglages du projet (**API Keys** et **Data API**), copie l'URL du projet et la clé **publishable** (ou l'ancienne clé `anon`), puis colle-les dans [`config.js`](config.js).

L'URL et la clé *publishable* peuvent être publiques : ce sont les règles de `setup.sql` qui protègent les fichiers. En revanche, ne mets **jamais** la clé `secret` / `service_role` dans ce dépôt : elle donne accès à tout.

## À savoir

- **Place (offre gratuite) :** 1 Go au total pour tous les comptes réunis, 50 Mo maximum par fichier.
- **Quota :** 100 Mo par compte, pour qu'un inconnu ne remplisse pas tout. Pour t'en donner plus (ici 700 Mo), lance dans SQL Editor, une fois ton compte créé :
  ```sql
  insert into public.cloud_quotas (user_id, max_bytes)
  select id, 700 * 1024 * 1024 from auth.users where email = 'TON-EMAIL'
  on conflict (user_id) do update set max_bytes = excluded.max_bytes;
  ```
  Le quota est vérifié au début de chaque envoi : le dernier fichier peut le dépasser un peu.
- **Fermer les inscriptions :** une fois les comptes voulus créés, désactive **Allow new users to sign up** dans Authentication.
- **E-mails :** sans serveur d'envoi à toi (SMTP), Supabase n'envoie des e-mails qu'aux membres de ton projet. « Mot de passe oublié » marche donc pour toi si tu utilises la même adresse que ton compte Supabase, mais pas pour les autres.
- **Pause :** un projet gratuit inutilisé pendant environ une semaine est mis en pause. Tes fichiers restent, il faut le relancer depuis le tableau de bord Supabase.
- **Confidentialité :** les utilisateurs ne voient pas les fichiers des autres, mais toi, propriétaire du projet Supabase, tu peux techniquement tout voir. Les fichiers ne sont pas chiffrés de bout en bout.
- **Sauvegarde :** garde toujours une copie de tes fichiers importants ailleurs.
