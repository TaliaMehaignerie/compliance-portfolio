import { test, expect } from '@playwright/test';
import { clouds, cloudOverlapMargin } from '../../src/enhancements/scenery/shapes.ts';

// Reads the number in `name="..."` from one SVG tag.
const attribute = (tag: string, name: string) => {
  const found = tag.match(new RegExp(`\\b${name}="(-?[\\d.]+)"`));
  if (!found) throw new Error(`${name} is missing from ${tag}`);
  return Number(found[1]);
};
const tags = (fragment: string, element: string) => [...fragment.matchAll(new RegExp(`<${element}\\b[^>]*>`, 'g'))].map((m) => m[0]);

type Circle = { x: number; y: number; r: number };
const circle = (tag: string): Circle => ({ x: attribute(tag, 'cx'), y: attribute(tag, 'cy'), r: attribute(tag, 'r') });
// How far two circles cut into each other; negative is the gap between them.
const overlap = (a: Circle, b: Circle) => a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y);
// How far a circle cuts into a rectangle: its radius less the distance from its centre to the rectangle.
const overlapRect = (c: Circle, rect: { x: number; y: number; width: number; height: number }) => {
  const dx = Math.max(rect.x - c.x, 0, c.x - (rect.x + rect.width));
  const dy = Math.max(rect.y - c.y, 0, c.y - (rect.y + rect.height));
  return c.r - Math.hypot(dx, dy);
};

test.describe('cloud shapes', () => {
  test('there are six clouds, each a base and three circles in a row, with a lit top and an underside', () => {
    expect(clouds).toHaveLength(6);
    for (const [i, cloud] of clouds.entries()) {
      expect(tags(cloud.body, 'rect'), `cloud ${i} base`).toHaveLength(1);
      expect(tags(cloud.body, 'circle'), `cloud ${i} circles`).toHaveLength(3);
      expect(tags(cloud.top, 'circle'), `cloud ${i} top`).toHaveLength(1);
      expect(tags(cloud.underside, 'rect'), `cloud ${i} underside`).toHaveLength(1);
    }
  });

  test(`every cloud is one connected shape: each circle overlaps its neighbour and the base by at least ${cloudOverlapMargin} units`, () => {
    for (const [i, cloud] of clouds.entries()) {
      const [baseTag] = tags(cloud.body, 'rect');
      const base = { x: attribute(baseTag!, 'x'), y: attribute(baseTag!, 'y'), width: attribute(baseTag!, 'width'), height: attribute(baseTag!, 'height') };
      const row = tags(cloud.body, 'circle').map(circle);
      for (const [j, c] of row.entries()) {
        expect(overlapRect(c, base), `cloud ${i}: circle ${j} into the base`).toBeGreaterThanOrEqual(cloudOverlapMargin);
        if (j > 0) expect(overlap(row[j - 1]!, c), `cloud ${i}: circle ${j - 1} into circle ${j}`).toBeGreaterThanOrEqual(cloudOverlapMargin);
      }
      // The lit top and the underside are painted over the body, so they must sit on it.
      const top = circle(tags(cloud.top, 'circle')[0]!);
      expect(Math.max(...row.map((c) => overlap(top, c))), `cloud ${i}: lit top on the body`).toBeGreaterThanOrEqual(cloudOverlapMargin);
      const [undersideTag] = tags(cloud.underside, 'rect');
      const underside = { x: attribute(undersideTag!, 'x'), y: attribute(undersideTag!, 'y'), width: attribute(undersideTag!, 'width'), height: attribute(undersideTag!, 'height') };
      expect(underside.x, `cloud ${i}: underside inside the base`).toBeGreaterThanOrEqual(base.x);
      expect(underside.x + underside.width, `cloud ${i}: underside inside the base`).toBeLessThanOrEqual(base.x + base.width);
      expect(underside.y, `cloud ${i}: underside inside the base`).toBeGreaterThanOrEqual(base.y);
      expect(underside.y + underside.height, `cloud ${i}: underside inside the base`).toBeLessThanOrEqual(base.y + base.height);
    }
  });

  test('the check would have caught the gap in the first version of the second cloud (the one in Tal\'s screenshot)', () => {
    const left = circle('<circle cx="586.8" cy="32.7" r="25.3"/>');
    const middle = circle('<circle cx="655.0" cy="20.6" r="37.4"/>');
    expect(overlap(left, middle)).toBeLessThan(0);
    expect(overlap(left, middle)).toBeLessThan(cloudOverlapMargin);
  });
});
