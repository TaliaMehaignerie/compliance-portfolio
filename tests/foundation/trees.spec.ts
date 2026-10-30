import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { ridgePaths, ridgeY, treeSpecs, trees } from '../../src/enhancements/scenery/shapes.ts';
import { luminanceCeiling, parseHex, parseTokens, relativeLuminance } from '../verify/lib/luminance.ts';

type Tree = { left: number; apex: number; right: number; foot: number; height: number };
const parse = (path: string): Tree[] =>
  [...path.matchAll(/M(\S+) (\S+) L(\S+) (\S+) L(\S+) (\S+) Z/g)].map((m) => ({ left: Number(m[1]), foot: Number(m[2]), apex: Number(m[4]), right: Number(m[5]), height: Number(m[2]) - Number(m[4]) }));
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

// The first version's trees, measured from its hand-drawn paths (foot to apex, in the 1200 x 300 ridge box).
const first = { front: { count: 69, meanHeight: 14.67, maxHeight: 19.0 }, mid: { count: 16, meanHeight: 15.22 } };

test.describe('ridge trees', () => {
  const front = parse(ridgePaths.frontTrees);
  const mid = parse(ridgePaths.midTrees);

  test('the front ridge\'s trees are at least 1.6 times as tall as the first version\'s', () => {
    expect(mean(front.map((t) => t.height))).toBeGreaterThanOrEqual(first.front.meanHeight * 1.6);
    expect(Math.max(...front.map((t) => t.height))).toBeGreaterThanOrEqual(first.front.maxHeight * 1.6);
    // And none is shorter than the first version's tallest was, so there are no stunted ones among them.
    expect(Math.min(...front.map((t) => t.height))).toBeGreaterThanOrEqual(first.front.maxHeight);
  });

  test('the second ridge has a set of smaller trees in proportion to the front ones, in clumps', () => {
    expect(mid.length).toBe(treeSpecs.mid.clumps.reduce((n, c) => n + c.count, 0));
    expect(front.length).toBe(treeSpecs.front.clumps.reduce((n, c) => n + c.count, 0));
    expect(mid.length).toBeGreaterThan(first.mid.count);
    // About half the size: the tallest mid tree is shorter than the shortest front tree.
    expect(Math.max(...mid.map((t) => t.height))).toBeLessThan(Math.min(...front.map((t) => t.height)));
    expect(mean(mid.map((t) => t.height)) / mean(front.map((t) => t.height))).toBeGreaterThan(0.35);
    expect(mean(mid.map((t) => t.height)) / mean(front.map((t) => t.height))).toBeLessThan(0.65);
    // Every clump has its trees inside its span.
    for (const [name, list] of [['front', front], ['mid', mid]] as const) {
      for (const clump of treeSpecs[name].clumps) {
        const inside = list.filter((t) => (t.left + t.right) / 2 >= clump.from - 6 && (t.left + t.right) / 2 <= clump.to + 6);
        expect(inside.length, `${name} clump ${clump.from} to ${clump.to}`).toBeGreaterThanOrEqual(clump.count);
      }
    }
  });

  test('every tree stands on its ridge: its foot is below the crest at both corners and it rises above it', () => {
    for (const [name, list, ridge] of [['front', front, ridgePaths.front], ['mid', mid, ridgePaths.mid]] as const) {
      for (const t of list) {
        const x = (t.left + t.right) / 2;
        for (const at of [t.left, x, t.right]) expect(t.foot, `${name} tree at ${x}`).toBeGreaterThan(ridgeY(ridge, at));
        expect(t.apex, `${name} tree at ${x}`).toBeLessThan(ridgeY(ridge, x));
      }
    }
  });

  test('the trees are the same on every build', () => {
    expect(trees(treeSpecs.front)).toBe(ridgePaths.frontTrees);
    expect(trees(treeSpecs.mid)).toBe(ridgePaths.midTrees);
  });

  test('the trees are a shade darker than their ridge in every state, within the luminance ceiling', () => {
    const tokens = parseTokens(readFileSync('src/styles/tokens.css', 'utf8'));
    const lum = (name: string) => relativeLuminance(parseHex(tokens[name]!));
    for (const state of ['top', 'middle', 'end']) {
      for (const ridge of ['mid', 'front']) {
        const tree = lum(`--color-ridge-${state}-${ridge}-trees`);
        const ground = lum(`--color-ridge-${state}-${ridge}`);
        expect(tree, `${state} ${ridge} trees`).toBeLessThanOrEqual(luminanceCeiling);
        // A contrast of at least 1.04:1 against the ridge underneath, which is visible on a flat fill.
        expect((ground + 0.05) / (tree + 0.05), `${state} ${ridge} trees against their ridge`).toBeGreaterThanOrEqual(1.04);
      }
    }
  });
});
