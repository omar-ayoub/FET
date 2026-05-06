import { describe, it, expect } from 'vitest';
import { generateUUID } from '../uuid';

describe('UUID Generation', () => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  it('returns a valid UUID v4 format', () => {
    const uuid = generateUUID();
    expect(uuid).toMatch(uuidRegex);
  });

  it('generates unique values', () => {
    const uuids = new Set<string>();
    const iterations = 1000;

    for (let i = 0; i < iterations; i++) {
      const uuid = generateUUID();
      uuids.add(uuid);
    }

    expect(uuids.size).toBe(iterations);
  });

  it('generates 36-character strings', () => {
    const uuid = generateUUID();
    expect(uuid.length).toBe(36);
  });

  it('has correct version indicator (4) in position 14', () => {
    const uuid = generateUUID();
    expect(uuid[14]).toBe('4');
  });

  it('has valid variant indicator (8, 9, a, or b) in position 19', () => {
    const uuid = generateUUID();
    const variantChar = uuid[19].toLowerCase();
    expect(['8', '9', 'a', 'b']).toContain(variantChar);
  });
});
