// cbor.js — CBOR encoder/decoder

const MT = { UNSIGNED: 0, NEGATIVE: 1, BYTE_STRING: 2, TEXT_STRING: 3, ARRAY: 4, MAP: 5, TAG: 6, SIMPLE: 7 };

// ===== Encode =====
export function encode(value) {
  const parts = [];
  encodeValue(value, parts);
  const totalLen = parts.reduce((s, p) => s + p.length, 0);
  const result = new Uint8Array(totalLen);
  let offset = 0;
  for (const p of parts) { result.set(p, offset); offset += p.length; }
  return result;
}

function encodeValue(value, parts) {
  if (value === null) { parts.push(new Uint8Array([0xF6])); return; }
  if (value === undefined) { parts.push(new Uint8Array([0xF7])); return; }
  if (value === true) { parts.push(new Uint8Array([0xF5])); return; }
  if (value === false) { parts.push(new Uint8Array([0xF4])); return; }
  
  if (typeof value === 'number') {
    if (Number.isInteger(value)) {
      if (value >= 0) encodeTypeAndValue(MT.UNSIGNED, value, parts);
      else encodeTypeAndValue(MT.NEGATIVE, -1 - value, parts);
    } else {
      // Float64
      const buf = new ArrayBuffer(8);
      new DataView(buf).setFloat64(0, value);
      parts.push(new Uint8Array([0xFB, ...new Uint8Array(buf)]));
    }
    return;
  }
  
  if (typeof value === 'string') {
    const bytes = new TextEncoder().encode(value);
    encodeTypeAndValue(MT.TEXT_STRING, bytes.length, parts);
    parts.push(bytes);
    return;
  }
  
  if (value instanceof Uint8Array) {
    encodeTypeAndValue(MT.BYTE_STRING, value.length, parts);
    parts.push(value);
    return;
  }
  
  if (Array.isArray(value)) {
    encodeTypeAndValue(MT.ARRAY, value.length, parts);
    for (const item of value) encodeValue(item, parts);
    return;
  }
  
  if (typeof value === 'object') {
    const entries = Object.entries(value);
    encodeTypeAndValue(MT.MAP, entries.length, parts);
    for (const [k, v] of entries) { encodeValue(k, parts); encodeValue(v, parts); }
    return;
  }
}

function encodeTypeAndValue(majorType, value, parts) {
  const mt = majorType << 5;
  if (value < 24) { parts.push(new Uint8Array([mt | value])); }
  else if (value < 256) { parts.push(new Uint8Array([mt | 24, value])); }
  else if (value < 65536) { parts.push(new Uint8Array([mt | 25, (value >> 8) & 0xFF, value & 0xFF])); }
  else if (value < 4294967296) {
    parts.push(new Uint8Array([mt | 26, (value >> 24) & 0xFF, (value >> 16) & 0xFF, (value >> 8) & 0xFF, value & 0xFF]));
  }
}

// ===== Decode =====
export function decode(data) {
  const result = decodeValue(data instanceof Uint8Array ? data : new Uint8Array(data), 0);
  return result.value;
}

function decodeValue(data, offset) {
  const initial = data[offset];
  const mt = initial >> 5;
  const ai = initial & 0x1F;
  
  let value, newOffset;
  
  if (mt === MT.SIMPLE) {
    if (ai === 20) return { value: false, offset: offset + 1 };
    if (ai === 21) return { value: true, offset: offset + 1 };
    if (ai === 22) return { value: null, offset: offset + 1 };
    if (ai === 23) return { value: undefined, offset: offset + 1 };
    if (ai === 27) { // float64
      const buf = new ArrayBuffer(8);
      const view = new Uint8Array(buf);
      for (let i = 0; i < 8; i++) view[i] = data[offset + 1 + i];
      return { value: new DataView(buf).getFloat64(0), offset: offset + 9 };
    }
  }
  
  // Decode argument
  const { value: arg, offset: argOffset } = decodeArg(data, offset);
  
  switch (mt) {
    case MT.UNSIGNED: return { value: arg, offset: argOffset };
    case MT.NEGATIVE: return { value: -1 - arg, offset: argOffset };
    case MT.BYTE_STRING: {
      const bytes = data.slice(argOffset, argOffset + arg);
      return { value: new Uint8Array(bytes), offset: argOffset + arg };
    }
    case MT.TEXT_STRING: {
      const bytes = data.slice(argOffset, argOffset + arg);
      return { value: new TextDecoder().decode(bytes), offset: argOffset + arg };
    }
    case MT.ARRAY: {
      const items = [];
      let pos = argOffset;
      for (let i = 0; i < arg; i++) {
        const r = decodeValue(data, pos);
        items.push(r.value);
        pos = r.offset;
      }
      return { value: items, offset: pos };
    }
    case MT.MAP: {
      const obj = {};
      let pos = argOffset;
      for (let i = 0; i < arg; i++) {
        const k = decodeValue(data, pos);
        const v = decodeValue(data, k.offset);
        obj[k.value] = v.value;
        pos = v.offset;
      }
      return { value: obj, offset: pos };
    }
    case MT.TAG: {
      const val = decodeValue(data, argOffset);
      return { value: { tag: arg, value: val.value }, offset: val.offset };
    }
    default: return { value: null, offset: offset + 1 };
  }
}

function decodeArg(data, offset) {
  const ai = data[offset] & 0x1F;
  if (ai < 24) return { value: ai, offset: offset + 1 };
  if (ai === 24) return { value: data[offset + 1], offset: offset + 2 };
  if (ai === 25) return { value: (data[offset + 1] << 8) | data[offset + 2], offset: offset + 3 };
  if (ai === 26) return { value: (data[offset + 1] << 24) | (data[offset + 2] << 16) | (data[offset + 3] << 8) | data[offset + 4], offset: offset + 5 };
  return { value: 0, offset: offset + 1 };
}
