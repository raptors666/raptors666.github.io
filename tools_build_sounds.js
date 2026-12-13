// Regénère sounds.js (sons encodés en base64 pour que le jeu marche en double-cliquant index.html)
const fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'sounds');
const map={idle:'loop_0.wav',e1:'loop_1_0.wav',e2:'loop_2_0.wav',e3:'loop_3_0.wav',e4:'loop_4_0.wav',e5:'loop_5_0.wav',start:'generic_car_startengine.wav',skid:'tires_squal_loop.wav'};
let out='// Généré automatiquement par tools_build_sounds.js\nwindow.SOUND_DATA={\n';
for(const[k,f] of Object.entries(map)) out+=`${k}:"${fs.readFileSync(path.join(dir,f)).toString('base64')}",\n`;
fs.writeFileSync(path.join(__dirname,'sounds.js'),out+'};\n');
console.log('ok');
