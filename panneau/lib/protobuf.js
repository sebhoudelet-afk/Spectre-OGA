'use strict';
// Encodage / décodage Protocol Buffers (proto3), piloté par schema.json.
// Champs proto3 : un champ simple absent vaut sa valeur par défaut ;
// un champ « optional » ou un sous-message absent vaut null.

const schema = require('./schema.json');

const WIRE = { float: 5, double: 1, bool: 0, uint32: 0, int32: 0, int64: 0, uint64: 0, string: 2 };
const wireOf = (f) => (f.kind === 'message' ? 2 : f.kind === 'enum' ? 0 : WIRE[f.type]);

// ---------- Décodage ----------

class Reader {
  constructor(buf) { this.buf = buf; this.pos = 0; }
  get done() { return this.pos >= this.buf.length; }
  need(n) { if (this.pos + n > this.buf.length) throw new Error('message tronqué'); }
  varint() {
    let result = 0n, shift = 0n;
    for (let i = 0; i < 10; i++) {
      this.need(1);
      const b = this.buf[this.pos++];
      result |= BigInt(b & 0x7f) << shift;
      if (!(b & 0x80)) return result;
      shift += 7n;
    }
    throw new Error('varint trop long');
  }
  bytes() {
    const n = Number(this.varint());
    this.need(n);
    const out = this.buf.subarray(this.pos, this.pos + n);
    this.pos += n;
    return out;
  }
  skip(wire) {
    if (wire === 0) this.varint();
    else if (wire === 1) { this.need(8); this.pos += 8; }
    else if (wire === 2) this.bytes();
    else if (wire === 5) { this.need(4); this.pos += 4; }
    else throw new Error(`type de champ inconnu (${wire})`);
  }
}

function defaultOf(f) {
  if (f.repeated) return [];
  if (f.optional || f.kind === 'message') return null;
  if (f.kind === 'enum') return schema.enums[f.type][0];
  if (f.type === 'string') return '';
  if (f.type === 'bool') return false;
  return 0;
}

function readValue(r, f) {
  if (f.kind === 'message') return decode(f.type, r.bytes());
  if (f.kind === 'enum') {
    const n = Number(BigInt.asIntN(32, r.varint()));
    return schema.enums[f.type][n] ?? `INCONNU_${n}`;
  }
  switch (f.type) {
    case 'float': { r.need(4); const v = r.buf.readFloatLE(r.pos); r.pos += 4; return v; }
    case 'double': { r.need(8); const v = r.buf.readDoubleLE(r.pos); r.pos += 8; return v; }
    case 'bool': return r.varint() !== 0n;
    case 'uint32': return Number(BigInt.asUintN(32, r.varint()));
    case 'int32': return Number(BigInt.asIntN(32, r.varint()));
    case 'uint64': return Number(BigInt.asUintN(64, r.varint()));
    case 'int64': return Number(BigInt.asIntN(64, r.varint()));
    case 'string': return r.bytes().toString('utf8');
    default: throw new Error(`type non géré : ${f.type}`);
  }
}

const byNumber = {};
for (const [name, fields] of Object.entries(schema.messages)) {
  byNumber[name] = new Map(fields.map((f) => [f.num, f]));
}

function decode(type, buf) {
  const out = {};
  for (const f of schema.messages[type]) out[f.name] = defaultOf(f);
  const r = new Reader(buf);
  while (!r.done) {
    const tag = Number(r.varint());
    const wire = tag & 7;
    const f = byNumber[type].get(tag >>> 3);
    if (!f) { r.skip(wire); continue; } // champ ajouté par une version plus récente du jeu
    const expected = wireOf(f);
    if (f.repeated && wire === 2 && expected !== 2) { // liste « packed »
      const sub = new Reader(r.bytes());
      while (!sub.done) out[f.name].push(readValue(sub, f));
    } else if (wire !== expected) {
      r.skip(wire); // le type a changé côté jeu : on ignore plutôt que de mal lire
    } else if (f.repeated) {
      out[f.name].push(readValue(r, f));
    } else {
      out[f.name] = readValue(r, f);
    }
  }
  return out;
}

// ---------- Encodage ----------

function varint(value) {
  let n = BigInt.asUintN(64, BigInt(value));
  const out = [];
  do {
    let b = Number(n & 0x7fn);
    n >>= 7n;
    if (n) b |= 0x80;
    out.push(b);
  } while (n);
  return Buffer.from(out);
}

function writeValue(f, v) {
  if (f.kind === 'message') { const b = encode(f.type, v); return Buffer.concat([varint(b.length), b]); }
  if (f.kind === 'enum') {
    const n = typeof v === 'number' ? v : Object.entries(schema.enums[f.type]).find(([, k]) => k === v)?.[0];
    if (n === undefined) throw new Error(`valeur inconnue pour ${f.type} : ${v}`);
    return varint(n);
  }
  switch (f.type) {
    case 'float': { const b = Buffer.alloc(4); b.writeFloatLE(v); return b; }
    case 'double': { const b = Buffer.alloc(8); b.writeDoubleLE(v); return b; }
    case 'bool': return varint(v ? 1 : 0);
    case 'string': { const b = Buffer.from(v, 'utf8'); return Buffer.concat([varint(b.length), b]); }
    default: return varint(Math.trunc(v));
  }
}

function encode(type, obj) {
  const parts = [];
  for (const f of schema.messages[type]) {
    const v = obj?.[f.name];
    if (v === undefined || v === null) continue;
    const wire = wireOf(f);
    if (f.repeated) {
      if (!v.length) continue;
      if (wire === 2) for (const x of v) parts.push(varint((f.num << 3) | 2), writeValue(f, x));
      else {
        const packed = Buffer.concat(v.map((x) => writeValue(f, x)));
        parts.push(varint((f.num << 3) | 2), varint(packed.length), packed);
      }
      continue;
    }
    if (!f.optional && f.kind !== 'message') {
      if (v === 0 || v === false || v === '' || (f.kind === 'enum' && v === schema.enums[f.type][0])) continue;
    }
    parts.push(varint((f.num << 3) | wire), writeValue(f, v));
  }
  return Buffer.concat(parts);
}

// ---------- Trames gRPC : 1 octet de compression + 4 octets de longueur ----------

function frame(payload) {
  const head = Buffer.alloc(5);
  head.writeUInt32BE(payload.length, 1);
  return Buffer.concat([head, payload]);
}

const MAX_FRAME = 4 * 1024 * 1024;

class Unframer {
  constructor() { this.buf = Buffer.alloc(0); }
  push(chunk) {
    this.buf = this.buf.length ? Buffer.concat([this.buf, chunk]) : chunk;
    const out = [];
    while (this.buf.length >= 5) {
      if (this.buf[0] !== 0) throw new Error('réponse compressée non prise en charge');
      const n = this.buf.readUInt32BE(1);
      if (n > MAX_FRAME) throw new Error('réponse trop grande');
      if (this.buf.length < 5 + n) break;
      out.push(this.buf.subarray(5, 5 + n));
      this.buf = this.buf.subarray(5 + n);
    }
    return out;
  }
}

module.exports = { schema, encode, decode, varint, frame, Unframer };
