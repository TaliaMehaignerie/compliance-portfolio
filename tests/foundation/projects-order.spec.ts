import { test, expect } from '@playwright/test';
import { sortByStage } from '../../src/config/projects-order.ts';

const entry = (id: string, stage: 'Assess' | 'Manage' | 'Enforce') => ({ id, stage });

test.describe('sortByStage', () => {
  test('orders by lifecycle stage, whatever the input order', () => {
    const shuffled = [entry('azure', 'Enforce'), entry('gap-analysis', 'Assess'), entry('nist-browser', 'Manage')];
    expect(sortByStage(shuffled).map((p) => p.id)).toEqual(['gap-analysis', 'nist-browser', 'azure']);
  });

  test('does not change its input', () => {
    const input = [entry('b', 'Manage'), entry('a', 'Assess')];
    sortByStage(input);
    expect(input.map((p) => p.id)).toEqual(['b', 'a']);
  });

  test('keeps file order for projects in the same stage', () => {
    const input = [entry('second', 'Manage'), entry('first', 'Assess'), entry('third', 'Manage')];
    expect(sortByStage(input).map((p) => p.id)).toEqual(['first', 'second', 'third']);
  });
});
