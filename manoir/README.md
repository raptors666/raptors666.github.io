# Le Manoir du Comte

Jeu de zombies en réalité virtuelle (Meta Quest 3S) et sur PC, seul ou à deux. Il se joue dans le navigateur, sans installation.

**Jouer : https://raptors666.github.io/manoir/**

## Sur le casque
1. Dans le casque, ouvre l'application **Navigateur** (Meta Quest Browser).
2. Va sur `raptors666.github.io/manoir/` et ajoute la page à tes favoris.
3. Clique sur **Jouer seul** ou **Créer une partie à deux**, puis sur **Entrer en VR**.
4. Tu arrives dans la station spatiale (salle d'attente). Reste dans le portail bleu pour partir vers le manoir.

| Manette | Action |
|---|---|
| Gâchette (chaque main) | tirer avec l'arme de cette main |
| B | menu des armes : pointer une arme, puis gâchette de la main qui doit la prendre |
| Bouton latéral | recharger l'arme de cette main |
| A | recharger les deux |
| Joystick gauche | marcher (clic : courir) |
| Joystick droit | tourner ; vers l'avant puis relâcher : se téléporter |
| X | lampe |
| Y | couper ou rouvrir le micro (à deux) |
| Autre main vide, près du canon | tenir l'AK-47 ou le fusil à pompe à deux mains |

## Avec un ami sur PC
Celui qui crée la partie donne son code à 4 lettres. Sur le PC, ouvre la même page, tape le code, puis :
- **Rejoindre** : il joue avec toi ;
- **Regarder** : le PC affiche ce que voit le joueur dans le casque (touche C : caméra extérieure).

PC : ZQSD ou WASD pour marcher, souris pour viser, clic pour un tir (maintenu : rafales de 4), R pour recharger, Maj pour courir, F pour la lampe, V pour le micro.

Chat vocal de proximité : clique sur **Activer le micro** avant d'entrer dans la partie (surtout avant la VR) et accepte la demande du navigateur. La voix vient de l'endroit où est l'autre joueur, baisse avec la distance (plus rien à 18 m) et s'étouffe derrière les murs. Elle passe directement d'un appareil à l'autre, sans enregistrement. Un casque audio sur le PC évite l'écho.

## Règles
- Salle d'attente : à deux, attendez-vous dans la station ; dès qu'un joueur reste 3 secondes dans le portail, tout le monde part.
- Zombie : 4 balles dans le corps ou 2 dans la tête.
- 5 niveaux : grand hall, bibliothèque, salle à manger, crypte, salle de bal avec le Comte.
- Le Comte : vise la tête ou le cœur vert (dégâts doublés). Ses boules vertes se détruisent en leur tirant dessus.

## Blender
- `blender/manoir_complet.blend` : tout le manoir meublé, la station spatiale, les 3 zombies et le boss animés, les 5 armes et les objets.
- `blender/references/` : images de référence générées avant la modélisation.
- `blender/scripts/` : scripts Python qui construisent les modèles, les textures, les lumières et les sons.

## Crédits
Modèles, textures et sons créés pour ce jeu, sauf :
- « Zombie (Game Ready / LowPoly / PSX / PS2) » de xqspx, https://sketchfab.com/3d-models/zombie-game-ready-lowpoly-psx-ps2-9a1ea69da99843c2b9e3c1821e6728c0, CC BY 4.0, adapté au squelette du jeu ;
- « zombi » de stasbelyk13, https://sketchfab.com/3d-models/zombi-bf2562338f7a40be800623c3af7f7c99, CC BY 4.0, adapté, allégé et éclairci ;
- sons du blaster : fichiers « blaster 2 » (freesound_community) et « blaster fx » (soundreality), raccourcis.

 Moteur 3D : three.js r188 (MIT). Réseau : PeerJS 1.5.5 (MIT), serveur public 0.peerjs.com.

## Armes

| Arme | Tir | Corps | Tête | Chargeur |
|---|---|---|---|---|
| Blaster | un clic = 1 tir, maintenu = rafales de 4 | 4 | 2 | 40 |
| Revolver | un par clic | 2 | 1 | 6 |
| Mitraillette | continu | 6 | 3 | 32 |
| Fusil à pompe | un par clic, 8 plombs | 1 de près | 1 | 6 |
| AK-47 | continu | 3 | 2 | 30 |

Sur PC : E ouvre le menu, clic droit tire avec l'arme de la main gauche, 1 à 5 changent vite d'arme. Seul, le temps s'arrête pendant le choix. Les réglages sont dans `js/armes.js`.

## Application pour le casque

Le jeu existe aussi en application Quest (`io.github.raptors666.manoir`), faite avec l'outil officiel de Meta (`@meta-quest/bubblewrap-core`, mode fenêtre). Elle ouvre cette page : il faut Internet, et chaque mise à jour du site met aussi l'application à jour. `/.well-known/assetlinks.json`, à la racine du site, prouve que l'application et le site vont ensemble : ne pas le supprimer. La clé de signature n'est pas dans ce dépôt, qui est public.
