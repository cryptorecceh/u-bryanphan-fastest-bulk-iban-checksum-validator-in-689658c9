// Fastest Bulk IBAN Checksum Validator in Node.
// One pass over the input bytes: spaces are skipped and a-z is upper-cased
// as bytes arrive, digit pairs are folded together, and the ISO 13616
// mod-97 remainder is only reduced once it grows past 9e13 (still exact
// in a double after one more *100 step). The first four characters are
// held back as `head` and combined at the end of the line, which is the
// same rotation the brief asks for: total = suffix * 10^6 + head, and
// 10^6 mod 97 = 27. As soon as a line is known invalid, the scan jumps
// straight to its newline with indexOf instead of walking every byte.
import * as fs from 'node:fs';

const name = fs.readdirSync('/input')[0];
const raw = fs.readFileSync('/input/' + name);
const buf = new Uint8Array(raw.buffer, raw.byteOffset, raw.length);
const n = buf.length;
let out = Buffer.allocUnsafe(n + 1024);
let o = 0;
let i = 0;

while (i < n) {
  if (o + 11 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2);
    out.copy(bigger);
    out = bigger;
  }
  // First non-space byte must be an ASCII letter, else XX INVALID.
  let b = buf[i];
  while (b === 32) { i++; if (i >= n) break; b = buf[i]; }
  let c0 = b;
  if (c0 >= 97 && c0 <= 122) c0 -= 32;
  if (i >= n || c0 < 65 || c0 > 90) {
    out[o++] = 88; out[o++] = 88; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    const nl = raw.indexOf(10, i);
    i = nl < 0 ? n : nl + 1;
    continue;
  }
  i++;
  // Second non-space byte likewise.
  b = buf[i];
  while (b === 32) { i++; if (i >= n) break; b = buf[i]; }
  let c1 = b;
  if (c1 >= 97 && c1 <= 122) c1 -= 32;
  if (i >= n || c1 < 65 || c1 > 90) {
    out[o++] = 88; out[o++] = 88; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    const nl = raw.indexOf(10, i);
    i = nl < 0 ? n : nl + 1;
    continue;
  }
  i++;
  // Check digits: exactly two digits, spaces may intervene.
  let head = (c0 - 55) * 100 + (c1 - 55);
  let ok = true;
  let len = 2;
  for (let k = 0; k < 2; k++) {
    b = buf[i];
    while (b === 32) { i++; if (i >= n) break; b = buf[i]; }
    if (i >= n || b < 48 || b > 57) { ok = false; break; }
    head = head * 10 + (b - 48);
    len++;
    i++;
  }
  // Body: fold digits (in pairs when possible) and letters into rem.
  let rem = 0;
  if (ok) {
    while (i < n) {
      b = buf[i];
      if (b >= 48 && b <= 57) {
        const b2 = buf[i + 1];
        if (b2 >= 48 && b2 <= 57) {
          rem = rem * 100 + (b - 48) * 10 + (b2 - 48);
          len += 2;
          i++;
        } else {
          rem = rem * 10 + (b - 48);
          len++;
        }
      } else if (b >= 65 && b <= 90) {
        rem = rem * 100 + (b - 55);
        len++;
      } else if (b >= 97 && b <= 122) {
        rem = rem * 100 + (b - 87);
        len++;
      } else if (b === 32) {
        i++;
        continue;
      } else if (b === 10) {
        break;
      } else {
        ok = false;
        break;
      }
      if (len > 34) { ok = false; break; }
      if (rem > 9e13) rem %= 97;
      i++;
    }
  }
  const valid = ok && len >= 15 && ((rem % 97) * 27 + head) % 97 === 1;
  out[o++] = c0; out[o++] = c1; out[o++] = 32;
  if (valid) {
    out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
  } else {
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
  }
  if (i < n && buf[i] !== 10) {
    const nl = raw.indexOf(10, i);
    i = nl < 0 ? n : nl + 1;
  } else {
    i++;
  }
}

fs.writeFileSync('/output/' + name.slice(0, -3) + '.out', out.subarray(0, o));
