# Le Manoir du Comte

Jeu de zombies en réalité virtuelle (Meta Quest 3S) et sur PC, seul ou à deux. Il se joue dans le navigateur, sans installation.

**Jouer : https://raptors666.github.io/manoir/**

## Sur le casque
1. Dans le casque, ouvre l'application **Navigateur** (Meta Quest Browser).
2. Va sur `raptors666.github.io/manoir/` et ajoute la page à tes favoris.
3. Clique sur **Jouer seul** ou **Créer une partie à deux**, puis sur **Entrer en VR**.

| Manette | Action |
|---|---|
| Gâchette | rafale de 4 rayons |
| Bouton latéral, A ou B | recharger |
| Joystick gauche | marcher (clic : courir) |
| Joystick droit | tourner ; vers l'avant puis relâcher : se téléporter |
| X ou Y | lampe |
| Gâchette de l'autre main | prendre le blaster dans cette main |

## Avec un ami sur PC
Celui qui crée la partie donne son code à 4 lettres. Sur le PC, ouvre la même page, tape le code, puis :
- **Rejoindre** : il joue avec toi ;
- **Regarder** : le PC affiche ce que voit le joueur dans le casque (touche C : caméra extérieure).

PC : ZQSD ou WASD pour marcher, souris pour viser, clic pour tirer, R pour recharger, Maj pour courir, F pour la lampe.

## Règles
- Zombie : 4 balles dans le corps ou 2 dans la tête.
- 5 niveaux : grand hall, bibliothèque, salle à manger, crypte, salle de bal avec le Comte.
- Le Comte : vise la tête ou le cœur vert (dégâts doublés). Ses boules vertes se détruisent en leur tirant dessus.

## Blender
- `blender/manoir_complet.blend` : tout le manoir meublé, les 3 zombies et le boss animés, le blaster et les objets.
- `blender/references/` : images de référence générées avant la modélisation.
- `blender/scripts/` : scripts Python qui construisent les modèles, les textures, les lumières et les sons.

## Crédits
Modèles, textures et sons créés pour ce jeu. Moteur 3D : three.js r188 (MIT). Réseau : PeerJS 1.5.5 (MIT), serveur public 0.peerjs.com.
