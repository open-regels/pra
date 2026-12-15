import { NativeModule, registerWebModule } from 'expo';

import type { Classification, Embedding, ModelAvailability, PhrasedAnswer } from './PraAssistant.types';

// The web demo (plan phase 9). There is no language model in the browser, so availability()
// says so and the app uses the scripted assistant. The sentence model does run: the same
// ONNX file as on Android, through ONNX Runtime Web. The Pages workflow publishes ONNX Runtime
// Web (ort/) and the model (model/) next to the demo; both load from the page's own site
// on first use, so no other site is involved. Without them, embed() fails and the assistant
// works on keywords, as before.

/** The demo's path, e.g. /pra/demo/app: set at build time (see app.config.ts). */
const BASE = process.env.EXPO_PUBLIC_WEB_BASE_URL ?? '';

type OrtTensor = { data: ArrayLike<number> };
type OrtSession = { outputNames: string[]; run(feeds: Record<string, unknown>): Promise<Record<string, OrtTensor>> };
type Ort = {
  env: { wasm: { wasmPaths: string; numThreads: number } };
  Tensor: new (type: 'int64', data: BigInt64Array, dims: number[]) => unknown;
  InferenceSession: { create(url: string, options: { executionProviders: string[] }): Promise<OrtSession> };
};

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.appendChild(s);
  });
}

let opening: Promise<{ ort: Ort; session: OrtSession }> | null = null;

function open() {
  opening ??= (async () => {
    if (!BASE) throw new Error('The sentence model is only published with the web demo');
    await loadScript(`${BASE}/ort/ort.wasm.min.js`);
    const ort = (globalThis as unknown as { ort: Ort }).ort;
    ort.env.wasm.wasmPaths = `${BASE}/ort/`;
    // One thread: more need cross-origin isolation, which GitHub Pages cannot switch on.
    ort.env.wasm.numThreads = 1;
    const session = await ort.InferenceSession.create(`${BASE}/model/intent-minilm.onnx`, { executionProviders: ['wasm'] });
    return { ort, session };
  })();
  opening.catch(() => (opening = null));
  return opening;
}

class PraAssistantModule extends NativeModule<{}> {
  availability(): ModelAvailability {
    return { status: 'unavailable', reason: 'notImplemented', languages: [] };
  }
  async phrase(): Promise<PhrasedAnswer> {
    throw new Error('The on-device model is not available on the web');
  }
  async classify(): Promise<Classification> {
    throw new Error('The on-device model is not available on the web');
  }
  /** The sentence model on a question's token ids; it loads (66 MB, cached by the browser) on first use. */
  async embed(ids: number[]): Promise<Embedding> {
    const { ort, session } = await open();
    const start = performance.now();
    const dims = [1, ids.length];
    const tokens = new ort.Tensor('int64', BigInt64Array.from(ids, (i) => BigInt(i)), dims);
    const mask = new ort.Tensor('int64', new BigInt64Array(ids.length).fill(BigInt(1)), dims);
    const out = await session.run({ input_ids: tokens, attention_mask: mask });
    return { embedding: Array.from(out[session.outputNames[0]].data), ms: Math.round(performance.now() - start) };
  }
}

export default registerWebModule(PraAssistantModule, 'PraAssistantModule');
