# Ma Maison 🏠

Commande tes prises connectées, lampes et spots depuis ton PC. Gratuit, sans abonnement et sans cloud.

- **Démo en ligne** (appareils virtuels) : https://raptors666.github.io/maison/
- **Pour tes vrais appareils** : double-clique sur `Ma-Maison.bat` (Windows 10 ou 11). La première fois, il télécharge Node.js (environ 90 Mo), puis la page s'ouvre dans le navigateur. Laisse la fenêtre noire ouverte ou réduite.

## Ce que ça fait
- Allumer, éteindre, régler la luminosité, la couleur et le blanc ; rangement par pièce ; « tout éteindre »
- **Ambiances** : mémorise l'état de plusieurs lampes et le remet en un clic
- **Programmes** : allumer ou éteindre à une heure donnée, les jours choisis (PC allumé et Ma Maison lancée)

## Marques prises en charge
| Marque | À savoir |
|---|---|
| Shelly, WLED, Tasmota | Rien à faire, sauf enlever le mot de passe s'il y en a un |
| TP-Link Tapo | Demande ton compte Tapo, et « Compatibilité tierce » activée dans l'appli |
| TP-Link Kasa | Modèles utilisant l'ancien protocole local |
| Philips Hue | Il faut le pont Hue ; on appuie sur son bouton une fois |
| Philips WiZ | « Communication locale » activée dans l'appli |

Pas pris en charge : Tuya / Smart Life, Matter, Alexa et Google Home. Les appareils doivent être sur le même réseau que le PC.

## Si ça bloque
- **Windows affiche « Windows a protégé votre ordinateur »** : c'est normal pour un fichier `.bat` téléchargé. Informations complémentaires > Exécuter quand même.
- **Le pare-feu demande une autorisation pour Node.js** : accepte pour les réseaux privés.
- **Un appareil ne répond plus** : sa box lui a peut-être donné une autre adresse. Retire-le et relance la recherche ; une adresse fixe dans la box évite que ça recommence.

## Sécurité
Le programme n'est accessible que depuis ce PC. Les réglages sont dans `%APPDATA%\MaMaison\maison.json`, hors du dossier du site, donc jamais publiés sur GitHub. Ce fichier contient le mot de passe Tapo **en clair** s'il a été renseigné.

## Code
`coeur.js` (logique commune), `app.js` (interface), `serveur/` (programme PC et un pilote par marque). Tests avec de faux appareils : `npm test`.
