import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode } from './cbor.js';

const roundtrip = (val) => decode(encode(val));

describe('Unsigned integers', () => {
  it('small (0-23)', () => { assert.equal(roundtrip(0), 0); assert.equal(roundtrip(10), 10); assert.equal(roundtrip(23), 23); });
  it('one byte (24-255)', () => { assert.equal(roundtrip(24), 24); assert.equal(roundtrip(255), 255); });
  it('two bytes', () => { assert.equal(roundtrip(256), 256); assert.equal(roundtrip(1000), 1000); });
  it('four bytes', () => { assert.equal(roundtrip(100000), 100000); });
});

describe('Negative integers', () => {
  it('-1', () => { assert.equal(roundtrip(-1), -1); });
  it('-100', () => { assert.equal(roundtrip(-100), -100); });
  it('-1000', () => { assert.equal(roundtrip(-1000), -1000); });
});

describe('Strings', () => {
  it('empty', () => { assert.equal(roundtrip(''), ''); });
  it('hello', () => { assert.equal(roundtrip('hello'), 'hello'); });
  it('unicode', () => { assert.equal(roundtrip('café'), 'café'); });
});

describe('Byte strings', () => {
  it('roundtrip', () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const result = roundtrip(bytes);
    assert.deepStrictEqual([...result], [1, 2, 3]);
  });
});

describe('Arrays', () => {
  it('empty', () => { assert.deepStrictEqual(roundtrip([]), []); });
  it('numbers', () => { assert.deepStrictEqual(roundtrip([1, 2, 3]), [1, 2, 3]); });
  it('mixed', () => { assert.deepStrictEqual(roundtrip([1, 'two', true]), [1, 'two', true]); });
  it('nested', () => { assert.deepStrictEqual(roundtrip([[1, 2], [3, 4]]), [[1, 2], [3, 4]]); });
});

describe('Maps (objects)', () => {
  it('empty', () => { assert.deepStrictEqual(roundtrip({}), {}); });
  it('string keys', () => { assert.deepStrictEqual(roundtrip({ a: 1, b: 2 }), { a: 1, b: 2 }); });
  it('nested', () => { assert.deepStrictEqual(roundtrip({ x: { y: 42 } }), { x: { y: 42 } }); });
});

describe('Booleans', () => {
  it('true', () => { assert.equal(roundtrip(true), true); });
  it('false', () => { assert.equal(roundtrip(false), false); });
});

describe('Null/Undefined', () => {
  it('null', () => { assert.equal(roundtrip(null), null); });
  it('undefined', () => { assert.equal(roundtrip(undefined), undefined); });
});

describe('Floats', () => {
  it('pi', () => { assert.ok(Math.abs(roundtrip(3.14) - 3.14) < 0.001); });
  it('negative float', () => { assert.ok(Math.abs(roundtrip(-2.5) - (-2.5)) < 0.001); });
});

describe('Complex', () => {
  it('complex object', () => {
    const obj = { name: 'Alice', age: 30, scores: [100, 95, 88], active: true, extra: null };
    assert.deepStrictEqual(roundtrip(obj), obj);
  });
});

describe('Compact encoding', () => {
  it('small int is 1 byte', () => { assert.equal(encode(0).length, 1); });
  it('true is 1 byte', () => { assert.equal(encode(true).length, 1); });
  it('null is 1 byte', () => { assert.equal(encode(null).length, 1); });
});
