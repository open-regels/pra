import { describe, expect, it } from 'vitest';

import { CONFIDENCE, rankIntents } from '../src/domain/assistant/intent/classify';
import { makeTokenizer, MAX_TOKENS, tokenizer, type Piece } from '../src/domain/assistant/intent/tokenize';
import vocab from '../src/domain/assistant/intent/vocab.json';
import fixture from './fixtures/intent-model.json';

// Written by scripts/intent-model/build.py with the reference tokenizer and the ONNX model.
const { tokens, samples } = fixture as {
  tokens: Record<string, number[]>;
  samples: { q: string; embedding: number[]; intent: string; confidence: number }[];
};

describe('the sentence model tokenizer', () => {
  const tokenize = makeTokenizer(vocab as unknown as Piece[]);

  it('splits every training and evaluation question as the reference tokenizer does', () => {
    const texts = Object.keys(tokens);
    expect(texts.length).toBeGreaterThan(1500);
    const different = texts.filter((q) => JSON.stringify(tokenize(q)) !== JSON.stringify(tokens[q]));
    expect(different).toEqual([]);
  });

  it('turns a character it has no piece for into one <unk>', () => {
    const ids = tokenize('Hallo 你好');
    expect(ids.filter((id) => id === 3)).toHaveLength(1);
  });

  it(`sends at most ${MAX_TOKENS} tokens, <s> and </s> included`, () => {
    const ids = tokenize('belasting '.repeat(200));
    expect(ids).toHaveLength(MAX_TOKENS);
    expect(ids[0]).toBe(0);
    expect(ids.at(-1)).toBe(2);
  });

  it('loads its vocabulary once, on first use', async () => {
    const [a, b] = await Promise.all([tokenizer(), tokenizer()]);
    expect(a).toBe(b);
    expect(a('Hoe begin ik?')).toEqual(tokens['Hoe begin ik?']);
  });
});

describe('the intent classifier', () => {
  it('chooses the intent the reference classifier chose, from the model’s embeddings', () => {
    expect(samples).toHaveLength(80);
    for (const s of samples) {
      const [top] = rankIntents(s.embedding);
      expect({ q: s.q, intent: top.intent }).toEqual({ q: s.q, intent: s.intent });
      expect(top.p).toBeCloseTo(s.confidence, 3);
    }
  });

  it('ranks every intent, with probabilities that add up to one', () => {
    const ranked = rankIntents(samples[0].embedding);
    expect(ranked).toHaveLength(18);
    expect(ranked.reduce((s, r) => s + r.p, 0)).toBeCloseTo(1, 6);
    expect(ranked[0].p).toBeGreaterThanOrEqual(ranked[1].p);
  });

  it('is confident about most of the evaluation questions', () => {
    expect(samples.filter((s) => s.confidence >= CONFIDENCE).length).toBeGreaterThan(70);
  });
});
