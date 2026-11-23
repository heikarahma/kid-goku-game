const fs = require('fs');
const path = require('path');

const modelsDir = path.join(__dirname, '..', 'assets', 'models');
const glbPath = path.join(modelsDir, 'goku_user.glb');
const outPath = path.join(modelsDir, 'goku_user_data.js');

const b64 = fs.readFileSync(glbPath).toString('base64');
fs.writeFileSync(outPath, 'window.GOKU_USER_MODEL_BASE64 = "data:model/gltf-binary;base64,' + b64 + '";\n');
console.log('Successfully generated assets/models/goku_user_data.js. Size:', fs.statSync(outPath).size);
