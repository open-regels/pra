"""Builds the assistant's sentence model (plan §7.2, docs/spikes.md §5.2).

  1. Takes the multilingual sentence model paraphrase-multilingual-MiniLM-L12-v2 (Apache-2.0)
     and keeps only the vocabulary in Latin and Greek script: the app's six languages need no
     other, and it halves the model.
  2. Exports it twice, with mean pooling and normalisation inside, weights quantised to 8 bits:
     to ONNX for Android (ONNX Runtime), and to Core ML for iOS. ONNX Runtime's iOS library
     cannot be downloaded at the moment (microsoft/onnxruntime#34408); once it can, iOS can
     run the ONNX model too and the Core ML export can go.
  3. Trains a logistic regression on the phrasings in train/ (none of them in the evaluation
     set), on the embeddings of both exports, and reports how each does on the evaluation set
     (src/domain/assistant/eval.ts).

Writes:
  modules/pra-assistant/android/src/main/assets/intent-minilm.onnx   the Android model
  modules/pra-assistant/ios/models/IntentModel.mlmodelc               the iOS model (compiled)
  src/domain/assistant/intent/vocab.json       the tokenizer's vocabulary, for tokenize.ts
  src/domain/assistant/intent/classifier.json  the regression's weights
  test/fixtures/intent-model.json              for the tests: the token ids the reference
                                               tokenizer gives, and the embeddings of the
                                               Dutch and Greek evaluation questions with the
                                               intent they get

Run from the repository root, on a Mac with Xcode (Python 3.12; see requirements.txt):
  python scripts/intent-model/build.py
"""

import json
import math
import pathlib
import shutil
import subprocess
import tempfile
import time

import coremltools as ct
import numpy as np
import onnxruntime as ort
import torch
from onnxruntime.quantization import QuantType, quantize_dynamic
from sklearn.linear_model import LogisticRegression
from tokenizers import Tokenizer
from transformers import AutoModel, AutoTokenizer

NAME = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
ROOT = pathlib.Path(__file__).resolve().parents[2]
HERE = pathlib.Path(__file__).resolve().parent
LANGUAGES = ["nl", "en", "fr", "el", "es", "de"]
OUT_ONNX = ROOT / "modules/pra-assistant/android/src/main/assets/intent-minilm.onnx"
OUT_COREML = ROOT / "modules/pra-assistant/ios/models/IntentModel.mlmodelc"
OUT_DIR = ROOT / "src/domain/assistant/intent"
OUT_FIXTURE = ROOT / "test/fixtures/intent-model.json"
MAX_TOKENS = 64


def keep_piece(piece: str) -> bool:
    """Latin (up to Latin Extended-A), Greek, general punctuation, the euro sign."""
    for c in piece:
        o = ord(c)
        if not (o < 0x180 or 0x370 <= o < 0x400 or 0x2000 <= o < 0x2070 or o == 0x20AC or c == "▁"):
            return False
    return True


class Embed(torch.nn.Module):
    """
    The BERT encoder written out with the model's own weights, then mean pooling and
    normalisation, as sentence-transformers computes it. Written out so that both converters
    see only plain operations (Core ML cannot convert the mask helpers in transformers).
    """

    def __init__(self, bert):
        super().__init__()
        self.bert = bert
        self.heads = bert.config.num_attention_heads
        self.size = bert.config.hidden_size // self.heads

    def forward(self, input_ids, attention_mask):
        e = self.bert.embeddings
        positions = torch.cumsum(torch.ones_like(input_ids), 1) - 1
        x = e.LayerNorm(e.word_embeddings(input_ids) + e.position_embeddings(positions) + e.token_type_embeddings(torch.zeros_like(input_ids)))
        mask = attention_mask.to(x.dtype)
        bias = (1.0 - mask[:, None, None, :]) * -1e4
        h, d = self.heads, self.size

        # One question at a time (batch 1): shapes read from tensors do not convert to Core ML.
        def split(t):
            return t.reshape(1, -1, h, d).transpose(1, 2)

        for layer in self.bert.encoder.layer:
            a = layer.attention
            q, k, v = split(a.self.query(x)), split(a.self.key(x)), split(a.self.value(x))
            w = torch.softmax(q @ k.transpose(-1, -2) / math.sqrt(d) + bias, dim=-1)
            c = (w @ v).transpose(1, 2).reshape(1, -1, h * d)
            x = a.output.LayerNorm(a.output.dense(c) + x)
            x = layer.output.LayerNorm(layer.output.dense(torch.nn.functional.gelu(layer.intermediate.dense(x))) + x)
        m = mask.unsqueeze(-1)
        mean = (x * m).sum(1) / m.sum(1).clamp(min=1e-9)
        return mean / mean.norm(dim=-1, keepdim=True)


def main() -> None:
    tok = AutoTokenizer.from_pretrained(NAME)
    model = AutoModel.from_pretrained(NAME, dtype=torch.float32).eval()
    vocab = json.loads(tok.backend_tokenizer.to_str())["model"]["vocab"]

    # 1. The vocabulary to keep; special tokens (<s> <pad> </s> <unk>) keep their ids 0-3.
    # Keeping only the most likely pieces cost too much: 60,000 gave 203 of 240, 30,000 gave 185.
    keep = [i for i, (piece, _) in enumerate(vocab) if i < 4 or keep_piece(piece)]
    new_id = {old: new for new, old in enumerate(keep)}
    emb = model.embeddings.word_embeddings.weight.data[keep].clone()
    model.embeddings.word_embeddings = torch.nn.Embedding.from_pretrained(emb, freeze=True, padding_idx=1)
    model.config.vocab_size = len(keep)
    print(f"vocabulary: {len(vocab)} -> {len(keep)}")
    embed = Embed(model).eval()

    # The written-out encoder must give what sentence-transformers gives.
    ids = torch.tensor([[0, 10, 11, 12, 13, 2]])
    with torch.no_grad():
        ref = model(input_ids=ids, attention_mask=torch.ones_like(ids)).last_hidden_state.mean(1)
        ref = ref / ref.norm(dim=-1, keepdim=True)
        assert torch.allclose(embed(ids, torch.ones_like(ids)), ref, atol=1e-5)

    # 2a. ONNX, for Android.
    OUT_ONNX.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        full = pathlib.Path(tmp) / "full.onnx"
        torch.onnx.export(
            embed, (ids, torch.ones_like(ids)), str(full), dynamo=False, opset_version=17,
            input_names=["input_ids", "attention_mask"], output_names=["embedding"],
            dynamic_axes={"input_ids": {1: "tokens"}, "attention_mask": {1: "tokens"}},
        )
        quantize_dynamic(str(full), str(OUT_ONNX), weight_type=QuantType.QInt8, op_types_to_quantize=["MatMul", "Gather"])
    print(f"ONNX: {OUT_ONNX.stat().st_size / 1e6:.1f} MB")

    # 2b. Core ML, for iOS: converted, quantised, and compiled so that the app needs no compiler.
    traced = torch.jit.trace(embed, (ids, torch.ones_like(ids)), strict=False)
    tokens = ct.RangeDim(lower_bound=2, upper_bound=MAX_TOKENS, default=16)
    mlmodel = ct.convert(
        traced,
        inputs=[ct.TensorType(name="input_ids", shape=(1, tokens), dtype=np.int32), ct.TensorType(name="attention_mask", shape=(1, tokens), dtype=np.int32)],
        outputs=[ct.TensorType(name="embedding")],
        minimum_deployment_target=ct.target.iOS16,  # the app supports iOS 16.4
        compute_precision=ct.precision.FLOAT32,
    )
    config = ct.optimize.coreml.OptimizationConfig(global_config=ct.optimize.coreml.OpLinearQuantizerConfig(mode="linear_symmetric", weight_threshold=2048))
    mlmodel = ct.optimize.coreml.linear_quantize_weights(mlmodel, config=config)
    with tempfile.TemporaryDirectory() as tmp:
        package = pathlib.Path(tmp) / "IntentModel.mlpackage"
        mlmodel.save(str(package))
        subprocess.run(["xcrun", "coremlcompiler", "compile", str(package), tmp], check=True, capture_output=True)
        shutil.rmtree(OUT_COREML, ignore_errors=True)
        OUT_COREML.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(pathlib.Path(tmp) / "IntentModel.mlmodelc", OUT_COREML)
    size = sum(f.stat().st_size for f in OUT_COREML.rglob("*") if f.is_file())
    print(f"Core ML: {size / 1e6:.1f} MB")

    # The vocabulary for the app's tokenizer, in the new order.
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    pieces = [[vocab[i][0], round(float(vocab[i][1]), 6)] for i in keep]
    (OUT_DIR / "vocab.json").write_text(json.dumps(pieces, ensure_ascii=False, separators=(",", ":")))

    # Texts: the training phrasings and the evaluation set.
    train = {l: json.loads((HERE / "train" / f"{l}.json").read_text()) for l in LANGUAGES}
    eval_js = "import('./src/domain/assistant/eval.ts').then(m => process.stdout.write(JSON.stringify(m.EVAL)))"
    evals = json.loads(subprocess.run(["node", "-e", eval_js], cwd=ROOT, capture_output=True, text=True, check=True).stdout)

    # The reference tokenizer: the original one, with the kept vocabulary.
    spec = json.loads(tok.backend_tokenizer.to_str())
    spec["model"]["vocab"] = [vocab[i] for i in keep]
    spec["model"]["unk_id"] = 3
    # <s> <pad> </s> <unk> keep their ids; <mask> is not needed.
    spec["added_tokens"] = [t for t in spec["added_tokens"] if t["id"] < 4]
    pruned = Tokenizer.from_str(json.dumps(spec))
    pruned.enable_truncation(MAX_TOKENS)

    fixture: dict[str, list[int]] = {}
    for l in LANGUAGES:
        for qs in train[l].values():
            for q in qs:
                fixture[q] = pruned.encode(q).ids
        for c in evals[l]:
            fixture[c["q"]] = pruned.encode(c["q"]).ids

    # 3. Embeddings as the app computes them (one question at a time), on both exports.
    session = ort.InferenceSession(str(OUT_ONNX), providers=["CPUExecutionProvider"])

    def onnx(text: str) -> np.ndarray:
        i = np.array([fixture[text]], dtype=np.int64)
        return session.run(None, {"input_ids": i, "attention_mask": np.ones_like(i)})[0][0]

    def coreml(text: str) -> np.ndarray:
        i = np.array([fixture[text]], dtype=np.int32)
        return np.array(mlmodel.predict({"input_ids": i, "attention_mask": np.ones_like(i)})["embedding"][0])

    # One classifier for both platforms: trained on the embeddings of each.
    intents = list(train["nl"].keys())
    tx, ty = [], []
    for l in LANGUAGES:
        for intent, qs in train[l].items():
            for q in qs:
                for e in (onnx(q), coreml(q)):
                    tx.append(e)
                    ty.append(intents.index(intent))
    clf = LogisticRegression(max_iter=3000, C=10).fit(np.array(tx), np.array(ty))

    samples = []
    for name, run in (("ONNX (Android)", onnx), ("Core ML (iOS)", coreml)):
        total, ms, scored, wrong, per = 0, [], [], [], []
        for l in LANGUAGES:
            ok = 0
            for c in evals[l]:
                t = time.perf_counter()
                e = run(c["q"])
                ms.append((time.perf_counter() - t) * 1000)
                p = clf.predict_proba([e])[0]
                got = intents[int(p.argmax())]
                ok += got == c["intent"]
                scored.append((float(p.max()), got == c["intent"]))
                if got != c["intent"]:
                    wrong.append(f"    {l}: {c['q']!r} -> {got} ({p.max():.2f}), expected {c['intent']}")
                if run is onnx and l in ("nl", "el"):
                    samples.append({"q": c["q"], "embedding": [round(float(x), 5) for x in e], "intent": got, "confidence": round(float(p.max()), 4)})
            total += ok
            per.append(f"{l} {ok}")
        print(f"{name}: {total}/240 ({', '.join(per)}), {np.median(ms):.1f} ms per question (median, Mac)")
        for th in (0.3, 0.4, 0.5):
            sure = [right for p, right in scored if p >= th]
            print(f"  confidence >= {th}: answers {len(sure)}, right {sum(sure)}; asks back for {len(scored) - len(sure)}, of which {sum(not r for p, r in scored if p < th)} would have been wrong")
        print("\n".join(wrong))

    (OUT_DIR / "classifier.json").write_text(json.dumps({
        "model": NAME,
        "intents": intents,
        "weights": [[round(float(w), 6) for w in row] for row in clf.coef_],
        "bias": [round(float(b), 6) for b in clf.intercept_],
    }, separators=(",", ":")))
    OUT_FIXTURE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FIXTURE.write_text(json.dumps({"tokens": fixture, "samples": samples}, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
