// Regénère sounds.js (sons encodés en base64 pour que le jeu marche en double-cliquant index.html)
const fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'sounds');
const map={idle:'eng_idle.wav',low:'eng_low.wav',mid:'eng_mid.wav',high:'eng_high.wav',start:'generic_car_startengine.wav',skid:'tires_squal_loop.wav'};
let out='// Généré automatiquement par tools_build_sounds.js\nwindow.SOUND_DATA={\n';
for(const[k,f] of Object.entries(map)) out+=`${k}:"${fs.readFileSync(path.join(dir,f)).toString('base64')}",\n`;
fs.writeFileSync(path.join(__dirname,'sounds.js'),out+'};\n');
console.log('ok');
