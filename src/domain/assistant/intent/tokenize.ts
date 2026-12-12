// The sentence model's tokenizer (plan §7.2): the SentencePiece Unigram tokenizer of
// paraphrase-multilingual-MiniLM-L12-v2, with the vocabulary scripts/intent-model/build.py
// keeps. It splits a question into the pieces with the highest total score (Viterbi), as the
// reference implementation does; test/intent-model.test.ts compares the two on every
// training and evaluation question.

/** A vocabulary entry: the piece and its log probability. Ids are the positions. */
export type Piece = [string, number];

/** At most this many tokens go to the model, <s> and </s> included. */
export const MAX_TOKENS = 64;

const BOS = 0;
const EOS = 2;
const UNK = 3;
/** The reference tokenizer scores an unknown character this much below the rarest piece. */
const UNK_PENALTY = 10;
/** Marks the start of a word. */
const SPACE = '▁';

export type Tokenizer = (text: string) => number[];

export function makeTokenizer(pieces: Piece[]): Tokenizer {
  const ids = new Map<string, number>();
  let longest = 0;
  let rarest = 0;
  pieces.forEach(([piece, score], id) => {
    if (id <= UNK) return; // special tokens are never matched in text
    ids.set(piece, id);
    longest = Math.max(longest, Array.from(piece).length);
    rarest = Math.min(rarest, score);
  });
  const unkScore = rarest - UNK_PENALTY;

  const word = (w: string): number[] => {
    const chars = Array.from(SPACE + w);
    const n = chars.length;
    const best = new Array<number>(n + 1).fill(-Infinity);
    const from = new Array<number>(n + 1).fill(-1);
    const via = new Array<number>(n + 1).fill(UNK);
    best[0] = 0;
    for (let i = 0; i < n; i++) {
      if (best[i] === -Infinity) continue;
      let single = false;
      let piece = '';
      for (let j = i + 1; j <= Math.min(n, i + longest); j++) {
        piece += chars[j - 1];
        const id = ids.get(piece);
        if (id === undefined) continue;
        if (j === i + 1) single = true;
        const score = best[i] + pieces[id][1];
        // Strictly better only: on a tie the earlier split wins, as in the reference.
        if (score > best[j]) {
          best[j] = score;
          from[j] = i;
          via[j] = id;
        }
      }
      // A character no piece covers becomes <unk>.
      if (!single && best[i] + unkScore > best[i + 1]) {
        best[i + 1] = best[i] + unkScore;
        from[i + 1] = i;
        via[i + 1] = UNK;
      }
    }
    const out: number[] = [];
    for (let j = n; j > 0; j = from[j]) out.push(via[j]);
    out.reverse();
    // Consecutive unknown characters become one <unk>.
    return out.filter((id, k) => !(id === UNK && out[k - 1] === UNK));
  };

  return (text) => {
    const words = text
      .normalize('NFKC')
      .replace(/[\u0000-\u0008\u000B\u000E-\u001F\u007F]/g, '')
      .split(/\s+/)
      .filter(Boolean);
    const tokens = words.flatMap(word).slice(0, MAX_TOKENS - 2);
    return [BOS, ...tokens, EOS];
  };
}

let shared: Promise<Tokenizer> | null = null;

/** The app's tokenizer; its vocabulary (2.8 MB) is loaded on first use. */
export function tokenizer(): Promise<Tokenizer> {
  shared ??= import('./vocab.json').then((m) => makeTokenizer((m.default ?? m) as unknown as Piece[]));
  return shared;
}
