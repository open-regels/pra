// Puts the assistant's sentence model and ONNX Runtime Web next to the web demo (plan phase 9),
// where modules/pra-assistant/src/PraAssistantModule.web.ts loads them on first use:
//   <demo>/model/intent-minilm.onnx   the same model as on Android
//   <demo>/ort/                       ONNX Runtime Web, the WebAssembly build only
//
// Usage: node scripts/web-demo-model.mjs <demo dir>
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [demo] = process.argv.slice(2);
if (!demo) {
  console.error('usage: node scripts/web-demo-model.mjs <demo dir>');
  process.exit(2);
}

const ortDist = join(root, 'node_modules/onnxruntime-web/dist');
const files = [
  [join(root, 'modules/pra-assistant/android/src/main/assets/intent-minilm.onnx'), 'model/intent-minilm.onnx'],
  ...['ort.wasm.min.js', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'].map((f) => [join(ortDist, f), `ort/${f}`]),
];
for (const [from, to] of files) {
  mkdirSync(dirname(join(demo, to)), { recursive: true });
  copyFileSync(from, join(demo, to));
  console.log(`web-demo-model: ${to}`);
}
