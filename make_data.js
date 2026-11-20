const fs = require('fs');
const path = require('path');

const glbPath = path.join(__dirname, 'goku.glb');
const outPath = path.join(__dirname, 'goku_model_data.js');

const b64 = fs.readFileSync(glbPath).toString('base64');
fs.writeFileSync(outPath, 'window.GOKU_MODEL_BASE64 = "data:model/gltf-binary;base64,' + b64 + '";\n');
console.log('Successfully generated goku_model_data.js. Size:', fs.statSync(outPath).size);
