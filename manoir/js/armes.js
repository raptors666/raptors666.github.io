// L'arsenal et le menu pour choisir ses armes (une par main)
import * as THREE from 'three';
// mode : rafale = un clic 1 balle, maintenu rafales de 4 ; auto = tant qu'on tient ; coup = une balle par clic
// deg : points par balle (un zombie en a 4, la tete compte double). canon, fut, ecran : reperes sur le modele (poignee a l'origine, canon vers -z)
export const ARMES = {
  blaster: { nom: 'Blaster', txt: 'Rayons bleus, rafales de 4', max: 40, mode: 'rafale', deg: 1, canon: [0, .062, -.27], ecran: [0, .118, .055], rech: 1.25, sonR: 'recharge', recul: 1, vib: [.75, 35], barres: [.35, .6, 1], pc: [0, 0, 0] },
  revolver: { nom: 'Revolver', txt: 'Lent, mais une balle dans la tête suffit', max: 6, mode: 'coup', cad: .34, deg: 2, son: 'tir_revolver', canon: [0, .086, -.27], ecran: [0, .134, .045], rech: 1.7, sonR: 'chargeur', recul: 2.2, vib: [1, 60], barres: [.65, .25, .15], pc: [0, -.01, 0] },
  mitraillette: { nom: 'Mitraillette', txt: 'Très rapide, idéale en double', max: 32, mode: 'auto', cad: .072, deg: .7, disp: .022, son: 'tir_mitraillette', canon: [0, .07, -.24], ecran: [0, .140, .09], rech: 1.5, sonR: 'chargeur', recul: .7, vib: [.5, 25], barres: [.25, 1, .8], pc: [0, -.01, 0] },
  pompe: { nom: 'Fusil à pompe', txt: 'Dévastateur de près', max: 6, mode: 'coup', cad: .8, deg: .8, plombs: 8, disp: .05, son: 'tir_pompe', apres: 'pompe', canon: [0, .082, -.57], fut: [0, .05, -.27], ecran: [0, .128, .04], rech: 2.3, sonR: 'chargeur', recul: 3, vib: [1, 110], barres: [1, .15, .15], pc: [0, -.015, .06] },
  ak47: { nom: 'AK-47', txt: 'Fusil mitrailleur puissant', max: 30, mode: 'auto', cad: .1, deg: 1.35, disp: .012, son: 'tir_ak', canon: [0, .06, -.52], fut: [0, .055, -.235], ecran: [0, .134, .06], rech: 1.9, sonR: 'chargeur', recul: 1.2, vib: [.8, 40], barres: [.5, .8, .75], pc: [0, -.02, .06] }
};
export const LISTE = Object.keys(ARMES), CHOIX = [...LISTE, 'vide'];
const FOND = '#0a0f1af2';
export class MenuArmes {
  constructor(scene, modeles, Ecran) {
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g); this.cases = []; this.ray = new THREE.Raycaster(); this.choisies = new Set();
    // le panneau s'ecrit toujours devant le decor (meme colle a un mur) et fixe la profondeur pour les modeles poses dessus
    const plaque = e => { const m = e.m.material; m.transparent = false; m.depthTest = m.depthWrite = true; m.depthFunc = THREE.AlwaysDepth; m.needsUpdate = true; e.m.renderOrder = 20; return e; };
    CHOIX.forEach((id, i) => {
      const e = plaque(new Ecran(384, 288, .40)); e.m.position.set((i % 3 - 1) * .42, i < 3 ? .16 : -.16, 0); e.m.userData.id = id; this.g.add(e.m); let mod = null;
      if (id !== 'vide') { mod = new THREE.Group(); const c = modeles[id].clone(), b = new THREE.Box3().setFromObject(c), t = b.getSize(new THREE.Vector3()), k = Math.min(.30 / t.z, .125 / t.y); c.position.copy(b.getCenter(new THREE.Vector3())).multiplyScalar(-1); mod.add(c); mod.scale.setScalar(k); mod.position.set(e.m.position.x, e.m.position.y + .028, .05); mod.rotation.y = Math.PI / 2; mod.traverse(o => { o.renderOrder = 21; o.castShadow = false; }); this.g.add(mod); }
      this.cases.push({ id, e, mod });
    });
    this.titre = plaque(new Ecran(1240, 110, 1.24)); this.titre.m.position.y = .37; this.g.add(this.titre.m); this.plans = this.cases.map(c => c.e.m);
  }
  get ouvert() { return this.g.visible; }
  ouvrir(cam) { const p = cam.getWorldPosition(new THREE.Vector3()), d = cam.getWorldDirection(new THREE.Vector3()).setY(0).normalize(); this.g.position.copy(p).addScaledVector(d, 1.15); this.g.position.y = p.y - .06; this.g.lookAt(p.x, this.g.position.y, p.z); this.g.updateMatrixWorld(true); this.g.visible = true; this.choisies.clear(); }
  fermer() { this.g.visible = false; }
  // case visee par un rayon, ou null
  viser(o, d) { this.ray.set(o, d); const h = this.ray.intersectObjects(this.plans, false)[0]; return h ? { id: h.object.userData.id, t: h.distance } : null; }
  // visees : [case visee par la main gauche, par la droite] ; tenues : [arme gauche, arme droite]
  animer(T, visees, tenues, vr) {
    this.titre.dessin(vr ? 'v' : 'p', (c, w, h) => { c.fillStyle = FOND; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.fillStyle = '#fff3df'; c.font = '40px Georgia'; c.fillText('Choisis tes armes', w / 2, 46); c.fillStyle = '#9fd0ff'; c.font = '30px Georgia'; c.fillText(vr ? 'Pointe une arme et appuie sur la gâchette : cette main la prend' : 'Clic gauche : main droite   ·   Clic droit : main gauche   ·   E : fermer', w / 2, 90); });
    for (const { id, e, mod } of this.cases) {
      const A = ARMES[id], g = tenues[0] === id, d = tenues[1] === id, v = visees.includes(id); if (mod) mod.rotation.y = Math.PI / 2 + (v ? Math.sin(T * 2.2) * .5 : .22);
      e.dessin(`${g}${d}${v}`, (c, w, h) => {
        c.fillStyle = v ? '#14284a' : FOND; c.fillRect(0, 0, w, h); c.lineWidth = v ? 10 : 4; c.strokeStyle = v ? '#6ab8ff' : g || d ? '#ff9a3c' : '#33405c'; c.strokeRect(5, 5, w - 10, h - 10); c.textAlign = 'center'; c.fillStyle = '#fff3df';
        if (!A) { c.font = '34px Georgia'; c.fillText('Main vide', w / 2, 120); c.font = '20px Georgia'; c.fillStyle = '#b9c4d8'; c.fillText('pour tenir une arme longue', w / 2, 158); c.fillText('à deux mains', w / 2, 184); }
        else { c.font = '29px Georgia'; c.fillText(A.nom, w / 2, 206); c.font = '18px Georgia'; c.fillStyle = '#b9c4d8'; c.fillText(A.txt, w / 2, 230, w - 30); ['Force', 'Cadence', 'Chargeur'].forEach((n, i) => { const x = 22 + i * 116; c.textAlign = 'left'; c.font = '15px Georgia'; c.fillStyle = '#b9c4d8'; c.fillText(n, x, 254); c.fillStyle = '#24304a'; c.fillRect(x, 260, 106, 8); c.fillStyle = '#6ab8ff'; c.fillRect(x, 260, 106 * A.barres[i], 8); }); }
        c.font = '19px Georgia'; c.fillStyle = '#ff9a3c'; if (g) { c.textAlign = 'left'; c.fillText('Gauche', 18, 32); } if (d) { c.textAlign = 'right'; c.fillText('Droite', w - 18, 32); }
      });
    }
  }
}
