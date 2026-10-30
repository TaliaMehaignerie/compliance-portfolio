// Static geometry for the Ridgeline scene, taken from the approved landing mockup (symbols `rg0`
// and `cg0`). Shapes carry no colour: Scenery.astro colours them from tokens, so the scene can be
// recoloured without touching this file. Ridge paths are drawn in a 1200 x 300 box and cloud shapes
// in a 1200 x 400 box, both stretched or sliced to fit the plane that holds them.
// Extracted once from the mockup and maintained by hand since; edit it only to change the artwork.

export const ridgeViewBox = '0 0 1200 300';
export const cloudViewBox = '0 0 1200 400';

const ridgeShapes = {
  far: 'M0 300 L0 134.6 L10 135.3 L20 135.5 L30 135.4 L40 135.2 L50 135.2 L60 135.4 L70 135.9 L80 136.8 L90 137.8 L100 138.7 L110 139.4 L120 139.7 L130 139.2 L140 138.1 L150 136.3 L160 133.9 L170 131.2 L180 128.4 L190 125.8 L200 123.7 L210 122.1 L220 121.1 L230 120.7 L240 120.7 L250 120.9 L260 121.1 L270 121.1 L280 120.8 L290 120.0 L300 118.9 L310 117.6 L320 116.3 L330 115.2 L340 114.6 L350 114.5 L360 115.0 L370 116.0 L380 117.4 L390 119.0 L400 120.4 L410 121.5 L420 121.9 L430 121.7 L440 120.8 L450 119.4 L460 117.5 L470 115.5 L480 113.5 L490 111.9 L500 110.6 L510 109.8 L520 109.3 L530 109.1 L540 108.9 L550 108.4 L560 107.6 L570 106.4 L580 104.6 L590 102.5 L600 100.2 L610 98.0 L620 96.1 L630 94.8 L640 94.2 L650 94.3 L660 95.3 L670 96.8 L680 98.7 L690 100.8 L700 102.7 L710 104.4 L720 105.6 L730 106.4 L740 107.0 L750 107.3 L760 107.8 L770 108.5 L780 109.6 L790 111.2 L800 113.2 L810 115.6 L820 118.1 L830 120.5 L840 122.5 L850 123.9 L860 124.6 L870 124.6 L880 124.0 L890 122.9 L900 121.6 L910 120.3 L920 119.3 L930 118.7 L940 118.7 L950 119.2 L960 120.0 L970 121.0 L980 122.0 L990 122.7 L1000 123.1 L1010 123.0 L1020 122.5 L1030 121.8 L1040 121.1 L1050 120.6 L1060 120.5 L1070 121.0 L1080 122.1 L1090 123.9 L1100 126.2 L1110 128.8 L1120 131.4 L1130 133.8 L1140 135.7 L1150 137.0 L1160 137.6 L1170 137.7 L1180 137.3 L1190 136.6 L1200 135.9 L1200 300Z',
  back: 'M0 300 L0 167.6 L10 168.3 L20 168.7 L30 168.7 L40 168.4 L50 167.9 L60 167.1 L70 166.2 L80 165.3 L90 164.5 L100 163.8 L110 163.2 L120 162.9 L130 162.7 L140 162.6 L150 162.5 L160 162.3 L170 162.0 L180 161.4 L190 160.5 L200 159.3 L210 157.7 L220 155.7 L230 153.6 L240 151.2 L250 148.8 L260 146.4 L270 144.2 L280 142.3 L290 140.7 L300 139.4 L310 138.5 L320 137.9 L330 137.5 L340 137.2 L350 137.0 L360 136.8 L370 136.5 L380 136.0 L390 135.3 L400 134.5 L410 133.5 L420 132.5 L430 131.6 L440 130.8 L450 130.2 L460 129.9 L470 130.0 L480 130.4 L490 131.2 L500 132.3 L510 133.6 L520 135.0 L530 136.3 L540 137.6 L550 138.7 L560 139.4 L570 139.9 L580 140.1 L590 139.9 L600 139.5 L610 139.0 L620 138.5 L630 138.0 L640 137.7 L650 137.5 L660 137.6 L670 138.0 L680 138.5 L690 139.2 L700 139.9 L710 140.7 L720 141.2 L730 141.6 L740 141.8 L750 141.7 L760 141.3 L770 140.6 L780 139.8 L790 139.0 L800 138.2 L810 137.6 L820 137.2 L830 137.2 L840 137.5 L850 138.2 L860 139.3 L870 140.7 L880 142.2 L890 144.0 L900 145.7 L910 147.3 L920 148.8 L930 150.1 L940 151.2 L950 152.0 L960 152.7 L970 153.3 L980 153.9 L990 154.6 L1000 155.4 L1010 156.5 L1020 157.8 L1030 159.4 L1040 161.2 L1050 163.2 L1060 165.2 L1070 167.2 L1080 169.0 L1090 170.6 L1100 171.8 L1110 172.6 L1120 173.0 L1130 173.1 L1140 172.7 L1150 172.1 L1160 171.3 L1170 170.4 L1180 169.6 L1190 168.8 L1200 168.2 L1200 300Z',
  mid: 'M0 300 L0 185.8 L10 186.2 L20 186.4 L30 186.2 L40 185.7 L50 184.9 L60 183.8 L70 182.5 L80 181.2 L90 179.9 L100 178.8 L110 177.9 L120 177.2 L130 176.8 L140 176.6 L150 176.6 L160 176.7 L170 176.8 L180 176.9 L190 176.8 L200 176.6 L210 176.2 L220 175.7 L230 175.1 L240 174.5 L250 174.0 L260 173.8 L270 173.9 L280 174.4 L290 175.2 L300 176.5 L310 178.0 L320 179.9 L330 181.8 L340 183.8 L350 185.8 L360 187.5 L370 189.1 L380 190.3 L390 191.4 L400 192.2 L410 192.9 L420 193.5 L430 194.2 L440 194.9 L450 195.8 L460 196.9 L470 198.2 L480 199.5 L490 200.9 L500 202.2 L510 203.4 L520 204.3 L530 205.0 L540 205.2 L550 205.1 L560 204.7 L570 204.0 L580 203.1 L590 202.3 L600 201.4 L610 200.8 L620 200.4 L630 200.2 L640 200.4 L650 200.8 L660 201.3 L670 202.0 L680 202.7 L690 203.3 L700 203.7 L710 203.9 L720 204.0 L730 203.8 L740 203.5 L750 203.2 L760 202.9 L770 202.7 L780 202.7 L790 202.9 L800 203.5 L810 204.2 L820 205.1 L830 206.1 L840 207.1 L850 208.0 L860 208.6 L870 209.0 L880 208.9 L890 208.5 L900 207.7 L910 206.5 L920 205.2 L930 203.8 L940 202.3 L950 200.9 L960 199.6 L970 198.6 L980 197.6 L990 196.9 L1000 196.1 L1010 195.4 L1020 194.6 L1030 193.6 L1040 192.5 L1050 191.0 L1060 189.4 L1070 187.5 L1080 185.5 L1090 183.5 L1100 181.6 L1110 180.0 L1120 178.6 L1130 177.6 L1140 176.9 L1150 176.7 L1160 176.8 L1170 177.1 L1180 177.6 L1190 178.2 L1200 178.7 L1200 300Z',
  front: 'M0 300 L0 248.6 L10 249.2 L20 249.7 L30 250.1 L40 250.4 L50 250.7 L60 251.0 L70 251.4 L80 251.9 L90 252.4 L100 253.1 L110 253.9 L120 254.7 L130 255.5 L140 256.2 L150 256.8 L160 257.3 L170 257.6 L180 257.7 L190 257.5 L200 257.2 L210 256.7 L220 256.0 L230 255.2 L240 254.4 L250 253.5 L260 252.7 L270 252.1 L280 251.5 L290 251.1 L300 250.8 L310 250.6 L320 250.5 L330 250.4 L340 250.3 L350 250.2 L360 250.0 L370 249.6 L380 249.2 L390 248.6 L400 247.9 L410 247.1 L420 246.3 L430 245.4 L440 244.7 L450 244.0 L460 243.5 L470 243.2 L480 243.1 L490 243.1 L500 243.3 L510 243.6 L520 244.0 L530 244.5 L540 244.9 L550 245.2 L560 245.4 L570 245.5 L580 245.4 L590 245.1 L600 244.7 L610 244.2 L620 243.7 L630 243.1 L640 242.5 L650 242.0 L660 241.5 L670 241.2 L680 241.0 L690 240.9 L700 240.9 L710 240.9 L720 240.9 L730 240.9 L740 240.8 L750 240.5 L760 240.0 L770 239.4 L780 238.6 L790 237.6 L800 236.6 L810 235.4 L820 234.2 L830 233.0 L840 231.9 L850 231.0 L860 230.2 L870 229.6 L880 229.1 L890 228.9 L900 228.8 L910 228.7 L920 228.8 L930 228.8 L940 228.9 L950 228.8 L960 228.7 L970 228.5 L980 228.3 L990 227.9 L1000 227.6 L1010 227.2 L1020 227.0 L1030 226.9 L1040 226.9 L1050 227.1 L1060 227.5 L1070 228.2 L1080 229.0 L1090 230.0 L1100 231.1 L1110 232.2 L1120 233.4 L1130 234.6 L1140 235.6 L1150 236.6 L1160 237.3 L1170 238.0 L1180 238.4 L1190 238.8 L1200 239.1 L1200 300Z',
  contours: ['M0 264.6 L10 265.2 L20 265.7 L30 266.1 L40 266.4 L50 266.7 L60 267.0 L70 267.4 L80 267.9 L90 268.4 L100 269.1 L110 269.9 L120 270.7 L130 271.5 L140 272.2 L150 272.8 L160 273.3 L170 273.6 L180 273.7 L190 273.5 L200 273.2 L210 272.7 L220 272.0 L230 271.2 L240 270.4 L250 269.5 L260 268.7 L270 268.1 L280 267.5 L290 267.1 L300 266.8 L310 266.6 L320 266.5 L330 266.4 L340 266.3 L350 266.2 L360 266.0 L370 265.6 L380 265.2 L390 264.6 L400 263.9 L410 263.1 L420 262.3 L430 261.4 L440 260.7 L450 260.0 L460 259.5 L470 259.2 L480 259.1 L490 259.1 L500 259.3 L510 259.6 L520 260.0 L530 260.5 L540 260.9 L550 261.2 L560 261.4 L570 261.5 L580 261.4 L590 261.1 L600 260.7 L610 260.2 L620 259.7 L630 259.1 L640 258.5 L650 258.0 L660 257.5 L670 257.2 L680 257.0 L690 256.9 L700 256.9 L710 256.9 L720 256.9 L730 256.9 L740 256.8 L750 256.5 L760 256.0 L770 255.4 L780 254.6 L790 253.6 L800 252.6 L810 251.4 L820 250.2 L830 249.0 L840 247.9 L850 247.0 L860 246.2 L870 245.6 L880 245.1 L890 244.9 L900 244.8 L910 244.7 L920 244.8 L930 244.8 L940 244.9 L950 244.8 L960 244.7 L970 244.5 L980 244.3 L990 243.9 L1000 243.6 L1010 243.2 L1020 243.0 L1030 242.9 L1040 242.9 L1050 243.1 L1060 243.5 L1070 244.2 L1080 245.0 L1090 246.0 L1100 247.1 L1110 248.2 L1120 249.4 L1130 250.6 L1140 251.6 L1150 252.6 L1160 253.3 L1170 254.0 L1180 254.4 L1190 254.8 L1200 255.1', 'M0 282.6 L10 283.2 L20 283.7 L30 284.1 L40 284.4 L50 284.7 L60 285.0 L70 285.4 L80 285.9 L90 286.4 L100 287.1 L110 287.9 L120 288.7 L130 289.5 L140 290.2 L150 290.8 L160 291.3 L170 291.6 L180 291.7 L190 291.5 L200 291.2 L210 290.7 L220 290.0 L230 289.2 L240 288.4 L250 287.5 L260 286.7 L270 286.1 L280 285.5 L290 285.1 L300 284.8 L310 284.6 L320 284.5 L330 284.4 L340 284.3 L350 284.2 L360 284.0 L370 283.6 L380 283.2 L390 282.6 L400 281.9 L410 281.1 L420 280.3 L430 279.4 L440 278.7 L450 278.0 L460 277.5 L470 277.2 L480 277.1 L490 277.1 L500 277.3 L510 277.6 L520 278.0 L530 278.5 L540 278.9 L550 279.2 L560 279.4 L570 279.5 L580 279.4 L590 279.1 L600 278.7 L610 278.2 L620 277.7 L630 277.1 L640 276.5 L650 276.0 L660 275.5 L670 275.2 L680 275.0 L690 274.9 L700 274.9 L710 274.9 L720 274.9 L730 274.9 L740 274.8 L750 274.5 L760 274.0 L770 273.4 L780 272.6 L790 271.6 L800 270.6 L810 269.4 L820 268.2 L830 267.0 L840 265.9 L850 265.0 L860 264.2 L870 263.6 L880 263.1 L890 262.9 L900 262.8 L910 262.7 L920 262.8 L930 262.8 L940 262.9 L950 262.8 L960 262.7 L970 262.5 L980 262.3 L990 261.9 L1000 261.6 L1010 261.2 L1020 261.0 L1030 260.9 L1040 260.9 L1050 261.1 L1060 261.5 L1070 262.2 L1080 263.0 L1090 264.0 L1100 265.1 L1110 266.2 L1120 267.4 L1130 268.6 L1140 269.6 L1150 270.6 L1160 271.3 L1170 272.0 L1180 272.4 L1190 272.8 L1200 273.1'],
} as const;

// A seeded generator, so the stars and trees are the same on every build.
export function seededRandom(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The trees, the numbers to tune by eye. Each tree is a triangle standing on a ridge's crest, in a clump:
// `count` trees spread (with some jitter) between x `from` and `to` of the 1200 x 300 ridge box, each
// between the two `height`s tall (box units) and `width` times its height wide, its foot `sink` units below
// the crest so no gap shows on a slope. The mid ridge's trees are in proportion to the front ridge's, about
// half the size, which is what makes the far ridge read as further away. (The first version had 69 front
// trees 10 to 19 tall and 16 mid trees 11 to 18 tall in one clump.)
export const treeSpecs = {
  front: {
    ridge: ridgeShapes.front,
    clumps: [
      { from: 26, to: 330, count: 38 },
      { from: 716, to: 1000, count: 32 },
    ],
    height: [22, 34],
    width: 0.46,
    sink: 3,
    seed: 5,
  },
  mid: {
    ridge: ridgeShapes.mid,
    clumps: [
      { from: 110, to: 250, count: 14 },
      { from: 416, to: 556, count: 16 },
      { from: 1030, to: 1160, count: 15 },
    ],
    height: [10, 16],
    width: 0.46,
    sink: 3,
    seed: 9,
  },
} as const;

// A ridge's crest height (box y) at x: its polygon is a point every 10 units, so this reads between two.
export function ridgeY(ridge: string, x: number): number {
  const points = [...ridge.matchAll(/L(\S+) (\S+?)(?=[ Z])/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
  const upper = points.findIndex(([px]) => px >= x);
  if (upper <= 0) return points[Math.max(upper, 0)]![1];
  const [x0, y0] = points[upper - 1]!;
  const [x1, y1] = points[upper]!;
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

type TreeSpec = { ridge: string; clumps: readonly { from: number; to: number; count: number }[]; height: readonly number[]; width: number; sink: number; seed: number };

// The trees of one ridge as the triangles of one path, `M x y L x y L x y Z` each.
export function trees(spec: TreeSpec): string {
  const next = seededRandom(spec.seed);
  const round = (n: number) => Math.round(n * 10) / 10;
  const out: string[] = [];
  for (const { from, to, count } of spec.clumps) {
    const step = (to - from) / count;
    for (let i = 0; i < count; i++) {
      const x = from + (i + 0.5) * step + (next() - 0.5) * step * 0.8;
      const height = spec.height[0]! + next() * (spec.height[1]! - spec.height[0]!);
      const half = (height * spec.width * (0.9 + next() * 0.2)) / 2;
      // The feet go below the crest at both corners, so the lower of the two sets the foot.
      const foot = Math.max(ridgeY(spec.ridge, x - half), ridgeY(spec.ridge, x), ridgeY(spec.ridge, x + half)) + spec.sink;
      out.push(`M${round(x - half)} ${round(foot)} L${round(x)} ${round(foot - height)} L${round(x + half)} ${round(foot)} Z`);
    }
  }
  return out.join(' ');
}

export const ridgePaths = {
  ...ridgeShapes,
  midTrees: trees(treeSpecs.mid),
  frontTrees: trees(treeSpecs.front),
};

export const contourStrokeWidth = 1.5;

// The line along a ridge's top edge: its polygon without the two corners at the bottom of the box. The
// dawn rim light is stroked along it and clipped to the polygon, so only the half inside the ridge shows.
export function crest(ridge: string): string {
  const line = ridge.replace(/^M\S+ \S+ L/, 'M').replace(/ L\S+ \S+Z$/, '');
  // A ridge written in another form would come back whole, and the rim would outline all of it.
  if (line.length >= ridge.length || line.endsWith('Z') || !line.startsWith('M')) throw new Error('crest(): a ridge is not "M x y L ... L x yZ"');
  return line;
}

// How far, in units of the 1200 x 400 box, a cloud's circles must overlap each other and the base so the
// cloud reads as one shape. tests/foundation/cloud-shapes.spec.ts fails any cloud that falls short.
export const cloudOverlapMargin = 3;

// SVG fragments for each of the six clouds, in the mockup's order. A cloud is four body shapes (a base and
// three circles), one lit top and one underside, painted in those tones and drifting as one unit.
export const clouds = [
  {
    body: '<rect x="70" y="70" width="230" height="18" rx="9.0"/><circle cx="141" cy="67.3" r="20.7"/><circle cx="185.0" cy="57.4" r="30.6"/><circle cx="229.8" cy="66.4" r="21.6"/>',
    top: '<circle cx="178.3" cy="50.7" r="19.0"/>',
    underside: '<rect x="93.0" y="79.0" width="184.0" height="9.0" rx="4.5"/>',
  },
  {
    body: '<rect x="500" y="36" width="310" height="22" rx="11.0"/><circle cx="601.2" cy="32.7" r="25.3"/><circle cx="655.0" cy="20.6" r="37.4"/><circle cx="709.8" cy="31.6" r="26.4"/>',
    top: '<circle cx="646.8" cy="12.4" r="23.2"/>',
    underside: '<rect x="531.0" y="47.0" width="248.0" height="11.0" rx="5.5"/>',
  },
  {
    body: '<rect x="880" y="112" width="190" height="14" rx="7.0"/><circle cx="940.8" cy="109.9" r="16.1"/><circle cx="975.0" cy="102.2" r="23.8"/><circle cx="1009.9" cy="109.2" r="16.8"/>',
    top: '<circle cx="969.8" cy="97.0" r="14.8"/>',
    underside: '<rect x="899.0" y="119.0" width="152.0" height="7.0" rx="3.5"/>',
  },
  {
    body: '<rect x="300" y="168" width="160" height="12" rx="6.0"/><circle cx="350.7" cy="166.2" r="13.8"/><circle cx="380.0" cy="159.6" r="20.4"/><circle cx="409.9" cy="165.6" r="14.4"/>',
    top: '<circle cx="375.5" cy="155.1" r="12.6"/>',
    underside: '<rect x="316.0" y="174.0" width="128.0" height="6.0" rx="3.0"/>',
  },
  {
    body: '<rect x="1010" y="28" width="150" height="13" rx="6.5"/><circle cx="1053.3" cy="26.1" r="14.9"/><circle cx="1085.0" cy="18.9" r="22.1"/><circle cx="1117.4" cy="25.4" r="15.6"/>',
    top: '<circle cx="1080.1" cy="14.0" r="13.7"/>',
    underside: '<rect x="1025.0" y="34.5" width="120.0" height="6.5" rx="3.2"/>',
  },
  {
    body: '<rect x="680" y="210" width="120" height="10" rx="5.0"/><circle cx="715.6" cy="208.5" r="11.5"/><circle cx="740.0" cy="203.0" r="17.0"/><circle cx="764.9" cy="208.0" r="12.0"/>',
    top: '<circle cx="736.3" cy="199.3" r="10.5"/>',
    underside: '<rect x="692.0" y="215.0" width="96.0" height="5.0" rx="2.5"/>',
  },
] as const;
