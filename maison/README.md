# Maisonnée

Un tableau de bord pour centraliser, contrôler et automatiser sa maison, sur téléphone, tablette, ordinateur ou écran mural, et à la voix : https://raptors666.github.io/maison/

## Essayer tout de suite
Ouvre la page et choisis **Visiter la maison témoin** : 24 appareils simulés, des routines et des ambiances prêtes à l'emploi.

## Relier de vrais appareils
Un site web ne peut pas parler directement à une ampoule ou à un thermostat. Maisonnée passe par [Home Assistant](https://www.home-assistant.io/), gratuit, qui gère Google Nest, Matter, Hue, Netatmo, Somfy, etc.

1. Installe Home Assistant chez toi et ajoute tes appareils.
2. Dans ton profil, onglet Sécurité, crée un **jeton d'accès longue durée**.
3. Dans Maisonnée : Réglages, puis Relier Home Assistant.

L'adresse dépend de l'endroit où tourne Maisonnée :

| Maisonnée ouverte depuis | Adresse de Home Assistant |
|---|---|
| `https://raptors666.github.io/maison/` | obligatoirement en `https://` (Nabu Casa ou ton propre certificat) |
| Home Assistant lui-même : copie le dossier `maison/` dans `config/www/`, puis ouvre `http://homeassistant.local:8123/local/maison/` | `http://homeassistant.local:8123` |

En `http://`, le navigateur coupe le micro, les notifications et l'installation. Préfère `https` si tu veux la voix.

Les caméras Nest récentes diffusent en WebRTC : Maisonnée n'affiche que l'image que Home Assistant fournit.

## La centrale et les autres appareils
- Le premier appareil configuré est la **centrale**. Il garde les données et exécute routines, réveils et rappels. **Il doit rester allumé, page ouverte au premier plan** : une vieille tablette branchée, en « mode écran », est idéale. Un téléphone en veille suspend la page.
- Pour ajouter un téléphone, un écran ou un proche : Réglages, Inviter, puis ouvre le lien sur l'autre appareil. Ça marche aussi à distance.
- Rôles : administrateur (tout), membre (tout sauf la configuration), invité (lumières, chauffage, musique). C'est la centrale qui vérifie les droits.
- La liaison est directe et chiffrée (WebRTC). Le serveur public de PeerJS sert à la mise en relation. Certains réseaux mobiles ou d'entreprise bloquent ce type de liaison.

## À la voix
Bouton micro, ou « OK Maison » si l'option est activée. La reconnaissance vocale existe dans Chrome, Edge et Safari ; partout ailleurs, on peut écrire.

« éteins le salon et ferme les volets », « chauffage à 19 degrés et demi », « minuteur de 10 minutes pour les pâtes », « réveille-moi à 7 h en semaine », « rappelle-moi d'appeler Paul demain à 18 h », « ajoute du lait à la liste », « mets FIP dans la cuisine », « quel temps demain ? », « combien de temps pour aller au travail ? », « diffuse à table », « qui est Marie Curie ? ».

Une porte n'est jamais déverrouillée par la voix seule (il faut confirmer à l'écran) ni par une routine.

## Limites à connaître
- **Ce n'est pas un système de sécurité.** Pour la fumée, l'intrusion ou la santé, garde des équipements dédiés et certifiés.
- Une attente (« puis attendre 2 minutes ») est perdue si la centrale est rechargée entre-temps.
- Le trafic en direct demande une clé TomTom gratuite ; sans elle, la durée est donnée hors trafic, avec un lien vers Google Maps.
- L'agenda est propre à Maisonnée. Il importe et exporte des fichiers `.ics`, sans se synchroniser avec Google Agenda.
- Les données restent dans le navigateur de la centrale : fais une sauvegarde de temps en temps (Réglages).

## Services utilisés
Météo et villes : Open-Meteo. Adresses : Photon. Trajets : OSRM ou TomTom. Radios : Radio France et Radio Browser. Podcasts : annuaire Apple. Réponses : Wikipédia.

## Pour modifier le code
Aucune compilation. `js/modele.js` contient l'état et les droits, `js/routines.js` le moteur, `js/comprendre.js` le français, `js/ha.js` Home Assistant, `js/vues.js` l'interface.

```bash
node --test maison/tests/*.mjs
```
