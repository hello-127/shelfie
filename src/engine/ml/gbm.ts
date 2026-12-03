// Gradient-boosted decision trees (GBM), small and dependency-free, so models trained in Node run unchanged in the
// browser. Regression uses squared loss; binary classification uses log loss with Newton leaf values.
// "Many small yes/no trees, each one correcting the mistakes of the trees before it."

export type TreeNode = { leaf: number } | { f: number; thr: number; l: TreeNode; r: TreeNode };

export interface GbmModel {
  kind: 'regression' | 'binary';
  /** What the regression output means (for growth models). */
  target?: 'sqrt_mu' | 'mu' | 'class';
  features: string[];
  /** For categorical one-hot features: the category names, in order. */
  categories?: Record<string, string[]>;
  init: number;
  lr: number;
  trees: TreeNode[];
  /** Held-out test metrics, filled by the training script. */
  metrics?: Record<string, number>;
  trainedOn?: string;
  /** Training-data range per category and feature: outside it the model is guessing. */
  ranges?: Record<string, Record<string, [number, number]>>;
}

export interface TrainOptions {
  kind: 'regression' | 'binary';
  nTrees?: number;
  maxDepth?: number;
  lr?: number;
  minLeaf?: number;
  /** Max candidate thresholds per feature (quantiles). */
  maxBins?: number;
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

function predictTree(n: TreeNode, x: number[]): number {
  while (!('leaf' in n)) n = (x[n.f] ?? 0) <= n.thr ? n.l : n.r;
  return n.leaf;
}

/** Raw score for regression; probability of class 1 for binary. */
export function predictGbm(m: GbmModel, x: number[]): number {
  let f = m.init;
  for (const t of m.trees) f += m.lr * predictTree(t, x);
  return m.kind === 'binary' ? sigmoid(f) : f;
}

function thresholds(values: number[], maxBins: number): number[] {
  const u = [...new Set(values)].sort((a, b) => a - b);
  if (u.length <= 1) return [];
  const mids: number[] = [];
  for (let i = 0; i < u.length - 1; i++) mids.push((u[i]! + u[i + 1]!) / 2);
  if (mids.length <= maxBins) return mids;
  const out: number[] = [];
  for (let k = 1; k <= maxBins; k++) out.push(mids[Math.floor((k * (mids.length - 1)) / (maxBins + 1))]!);
  return [...new Set(out)];
}

/**
 * Fit one tree to gradients g and hessians h (squared loss: g = residual, h = 1).
 * Leaf value = sum(g) / sum(h); split gain = G_L^2/H_L + G_R^2/H_R - G^2/H.
 */
function buildTree(X: number[][], g: number[], h: number[], idx: number[], depth: number, o: Required<TrainOptions>, cuts: number[][]): TreeNode {
  let G = 0, H = 0;
  for (const i of idx) { G += g[i]!; H += h[i]!; }
  const leaf = { leaf: H > 0 ? G / (H + 1e-9) : 0 };
  if (depth >= o.maxDepth || idx.length < 2 * o.minLeaf) return leaf;
  let best = { gain: 1e-9, f: -1, thr: 0 };
  const parent = (G * G) / (H + 1e-9);
  for (let f = 0; f < cuts.length; f++) {
    for (const thr of cuts[f]!) {
      let GL = 0, HL = 0, nL = 0;
      for (const i of idx) if (X[i]![f]! <= thr) { GL += g[i]!; HL += h[i]!; nL++; }
      const nR = idx.length - nL;
      if (nL < o.minLeaf || nR < o.minLeaf) continue;
      const GR = G - GL, HR = H - HL;
      const gain = (GL * GL) / (HL + 1e-9) + (GR * GR) / (HR + 1e-9) - parent;
      if (gain > best.gain) best = { gain, f, thr };
    }
  }
  if (best.f < 0) return leaf;
  const L: number[] = [], R: number[] = [];
  for (const i of idx) (X[i]![best.f]! <= best.thr ? L : R).push(i);
  return { f: best.f, thr: best.thr, l: buildTree(X, g, h, L, depth + 1, o, cuts), r: buildTree(X, g, h, R, depth + 1, o, cuts) };
}

export function trainGbm(X: number[][], y: number[], features: string[], opts: TrainOptions): GbmModel {
  const o: Required<TrainOptions> = { nTrees: 150, maxDepth: 3, lr: 0.1, minLeaf: 5, maxBins: 32, ...opts };
  const n = y.length;
  const mean = y.reduce((a, b) => a + b, 0) / Math.max(n, 1);
  const init = o.kind === 'binary' ? Math.log(Math.max(mean, 1e-6) / Math.max(1 - mean, 1e-6)) : mean;
  const F = new Array<number>(n).fill(init);
  const nFeat = X[0]?.length ?? 0;
  const cuts = Array.from({ length: nFeat }, (_, f) => thresholds(X.map((r) => r[f]!), o.maxBins));
  const all = Array.from({ length: n }, (_, i) => i);
  const trees: TreeNode[] = [];
  const g = new Array<number>(n), h = new Array<number>(n);
  for (let t = 0; t < o.nTrees; t++) {
    for (let i = 0; i < n; i++) {
      if (o.kind === 'binary') { const p = sigmoid(F[i]!); g[i] = y[i]! - p; h[i] = Math.max(p * (1 - p), 1e-6); }
      else { g[i] = y[i]! - F[i]!; h[i] = 1; }
    }
    const tree = buildTree(X, g, h, all, 0, o, cuts);
    trees.push(tree);
    for (let i = 0; i < n; i++) F[i] = F[i]! + o.lr * predictTree(tree, X[i]!);
  }
  return { kind: o.kind, features, init, lr: o.lr, trees };
}
