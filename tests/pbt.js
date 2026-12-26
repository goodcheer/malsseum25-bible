/**
 * Lightweight, Deterministic Seeded Property-Based Testing (PBT) Engine
 * Zero external dependencies — supports reproducible seeds (PBT_SEED), composable generators,
 * and automatic counterexample shrinking for Node's built-in `node:test` runner.
 */

export function createRng(seed = 20261226) {
  let state = seed >>> 0;
  return {
    seed: state,
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    float(min, max) {
      return min + this.next() * (max - min);
    },
    pick(arr) {
      return arr[this.int(0, arr.length - 1)];
    }
  };
}

function makeArb(generate, shrink = () => []) {
  return {
    generate,
    shrink,
    map(fn) {
      return makeArb(
        (rng) => fn(generate(rng)),
        () => []
      );
    },
    filter(pred, maxTries = 50) {
      return makeArb(
        (rng) => {
          for (let i = 0; i < maxTries; i++) {
            const v = generate(rng);
            if (pred(v)) return v;
          }
          throw new Error('Arbitrary.filter exceeded maxTries');
        },
        (v) => shrink(v).filter(pred)
      );
    }
  };
}

const CHOSUNG_LIST = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

export const arb = {
  constant(val) {
    return makeArb(() => val);
  },

  constantFrom(...values) {
    if (values.length === 0) throw new Error('constantFrom requires at least 1 value');
    return makeArb((rng) => rng.pick(values));
  },

  boolean() {
    return makeArb(
      (rng) => rng.next() < 0.5,
      (v) => (v ? [false] : [])
    );
  },

  integer(min, max) {
    return makeArb(
      (rng) => rng.int(min, max),
      (v) => {
        const target = min <= 0 && max >= 0 ? 0 : min;
        if (v === target) return [];
        const mid = target + Math.trunc((v - target) / 2);
        const candidates = [target];
        if (mid !== target && mid !== v) candidates.push(mid);
        return candidates;
      }
    );
  },

  float(min, max) {
    return makeArb(
      (rng) => rng.float(min, max),
      (v) => {
        const rounded = Math.round(v * 10) / 10;
        return rounded !== v && rounded >= min && rounded <= max ? [rounded] : [];
      }
    );
  },

  oneOf(...arbs) {
    return makeArb((rng) => rng.pick(arbs).generate(rng));
  },

  array(itemArb, { minLength = 0, maxLength = 12 } = {}) {
    return makeArb(
      (rng) => {
        const len = rng.int(minLength, maxLength);
        const out = [];
        for (let i = 0; i < len; i++) out.push(itemArb.generate(rng));
        return out;
      },
      (arr) => {
        if (!Array.isArray(arr) || arr.length <= minLength) return [];
        const candidates = [];
        if (minLength === 0) candidates.push([]);
        const half = Math.max(minLength, Math.floor(arr.length / 2));
        if (half < arr.length) candidates.push(arr.slice(0, half));
        if (arr.length - 1 >= minLength) {
          candidates.push(arr.slice(0, arr.length - 1));
          candidates.push(arr.slice(1));
        }
        return candidates;
      }
    );
  },

  subarray(source, { minLength = 0, maxLength = source.length } = {}) {
    return makeArb((rng) => {
      const len = rng.int(minLength, Math.min(maxLength, source.length));
      const copy = [...source];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = rng.int(0, i);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy.slice(0, len);
    });
  },

  stringOf(alphabet, { minLength = 0, maxLength = 16 } = {}) {
    return makeArb(
      (rng) => {
        const len = rng.int(minLength, maxLength);
        let out = '';
        for (let i = 0; i < len; i++) {
          out += alphabet[rng.int(0, alphabet.length - 1)];
        }
        return out;
      },
      (s) => {
        if (typeof s !== 'string' || s.length <= minLength) return [];
        const cands = [];
        const half = Math.max(minLength, Math.floor(s.length / 2));
        if (half < s.length) cands.push(s.slice(0, half));
        if (s.length - 1 >= minLength) cands.push(s.slice(0, -1));
        return cands;
      }
    );
  },

  asciiWord({ minLength = 1, maxLength = 12 } = {}) {
    return arb.stringOf('abcdefghijklmnopqrstuvwxyz0123456789', { minLength, maxLength });
  },

  hangulSyllable() {
    // Common modern Hangul syllables across 0xAC00..0xD7A3
    return makeArb((rng) => String.fromCharCode(rng.int(0xac00, 0xd7a3)));
  },

  hangulWord({ minLength = 2, maxLength = 6 } = {}) {
    return makeArb(
      (rng) => {
        const len = rng.int(minLength, maxLength);
        let s = '';
        for (let i = 0; i < len; i++) s += String.fromCharCode(rng.int(0xac00, 0xd7a3));
        return s;
      },
      (s) => (s.length > minLength ? [s.slice(0, -1)] : [])
    );
  },

  chosungString({ minLength = 1, maxLength = 6 } = {}) {
    return arb.stringOf(CHOSUNG_LIST, { minLength, maxLength });
  },

  tuple(...arbs) {
    return makeArb(
      (rng) => arbs.map((a) => a.generate(rng)),
      (vals) => {
        const out = [];
        for (let i = 0; i < arbs.length; i++) {
          for (const shrunk of arbs[i].shrink(vals[i])) {
            const copy = [...vals];
            copy[i] = shrunk;
            out.push(copy);
          }
        }
        return out;
      }
    );
  },

  record(spec) {
    const keys = Object.keys(spec);
    return makeArb(
      (rng) => {
        const obj = {};
        for (const k of keys) obj[k] = spec[k].generate(rng);
        return obj;
      },
      (obj) => {
        const out = [];
        for (const k of keys) {
          for (const shrunk of spec[k].shrink(obj[k])) {
            out.push({ ...obj, [k]: shrunk });
          }
        }
        return out;
      }
    );
  }
};

/**
 * Runs a synchronous or asynchronous property predicate across `runs` generated inputs.
 * Automatically shrinks failing counterexamples and reports the exact seed for replay.
 */
export async function assertProperty(arbitrary, predicate, options = {}) {
  const runs = options.runs ?? 100;
  const envSeed = process.env.PBT_SEED ? parseInt(process.env.PBT_SEED, 10) : null;
  const seed = Number.isInteger(envSeed) ? envSeed : (options.seed ?? 20261226);
  const rng = createRng(seed);

  for (let i = 0; i < runs; i++) {
    const sample = arbitrary.generate(rng);
    let failure = null;
    try {
      const res = await predicate(sample, i);
      if (res === false) {
        failure = new Error('Property returned false');
      }
    } catch (err) {
      failure = err;
    }

    if (failure) {
      // Attempt up to 30 shrinking steps to produce a minimal counterexample
      let bestSample = sample;
      let bestErr = failure;
      for (let step = 0; step < 30; step++) {
        const candidates = arbitrary.shrink(bestSample);
        let improved = false;
        for (const cand of candidates) {
          try {
            const res = await predicate(cand, i);
            if (res === false) {
              bestSample = cand;
              bestErr = new Error('Property returned false');
              improved = true;
              break;
            }
          } catch (err) {
            bestSample = cand;
            bestErr = err;
            improved = true;
            break;
          }
        }
        if (!improved) break;
      }

      const detail = (() => {
        try {
          return JSON.stringify(bestSample);
        } catch {
          return String(bestSample);
        }
      })();
      const wrapped = new Error(
        `Property failed on run ${i + 1}/${runs} (seed=${seed})\n` +
          `Counterexample: ${detail}\n` +
          `Cause: ${bestErr?.message || bestErr}`,
        { cause: bestErr }
      );
      throw wrapped;
    }
  }
}
