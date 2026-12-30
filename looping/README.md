# Méga Looping

Jeu de montagnes russes en réalité virtuelle (Meta Quest 3S), en réalité mixte et sur PC. Il se joue dans le navigateur, sans installation.

**Jouer : https://raptors666.github.io/looping/**

## Sur le casque
1. Ouvre l'application **Navigateur** (Meta Quest Browser) et va sur `raptors666.github.io/looping/`.
2. Clique sur **Entrer en VR**, ou sur **Construire dans ma chambre** : le circuit part de ton vrai sol, entre tes meubles (sans île).
3. **Faire un tour** : circuit tout prêt. **Défis** : 12 niveaux avec anneaux et étoiles. **Bac à sable** : construction libre, sauvegardée toute seule (un circuit par monde).

| Manette | Action |
|---|---|
| Gâchette sur la boule jaune, puis tirer | dessiner le rail |
| Gâchette sur un point blanc | déformer la voie |
| Gâchette sur le menu de l'autre main | choisir un outil, une pièce, un décor |
| Bouton latéral | attraper l'île ; à deux mains : tourner et agrandir |
| A / B | annuler / monter dans le train (ou en descendre) |
| X / Y | changer de vue pendant le tour / réglages |
| Joysticks | se déplacer / tourner et zoomer |

## Dans ta chambre
1. **Scanner ma chambre** ouvre le scan de pièce du casque (murs, puis meubles à ajouter). Accepte l'accès aux données spatiales. Si le bouton ne marche pas : Paramètres du casque, Configuration de l'espace.
2. Les murs trouvés s'affichent en bleu, les meubles en jaune. Appuie sur **Commencer**.
3. Pose ta gare en visant le sol, le lit ou le bureau, puis tire la boule jaune.
4. Le rail s'arrête au mur : vise alors un autre mur (ou le sol) et appuie, le train ressortira là par un portail.
5. **Finir tout seul** ramène à la gare, par un portail si un mur ou un meuble gêne. **Lancer le train** : il tourne en boucle dans ta vraie chambre.

Bouton latéral : déplacer le circuit ; à deux mains : changer sa taille. **Monter** : tu deviens tout petit, dans une copie géante de ta chambre en formes simples (le casque ne peut pas agrandir l'image de ses caméras).

PC : les commandes sont sur la page d'accueil du jeu.

## Bon à savoir
- La première montée a une chaîne automatique. Ensuite le train n'a que son élan : une chaîne ou un turbo le relance.
- Voie pas finie = le train s'envole… et explose, sauf s'il retombe sur un autre rail.
- Mal au cœur ? Réglages : « Tour confortable » garde la tête droite.

## Fichiers
`js/voie.js` courbe et pièces, `js/train.js` physique, `js/monde.js` mondes et décors, `js/niveaux.js` défis, `js/rendu.js` maillages, `js/panneau.js` menus, `js/sons.js` sons, `js/main.js` le jeu.
Le moteur 3D (three.js r188, MIT) est celui de `manoir/lib/` : ne pas supprimer ce dossier. Tout le reste (décors, sons, musique) est fabriqué par le code. Idée inspirée de CoasterMania, sans aucun de ses fichiers.
