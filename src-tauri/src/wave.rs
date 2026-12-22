//! Lossless packing for 16-bit PCM sound. The package holds packed files, and the shell gives the page the exact
//! original bytes. The method is linear prediction with Rice-coded remainders, the same idea as FLAC.
//!
//! Layout: magic, total length, start and length of the samples, channels, then the bytes around the samples as they
//! are, then the blocks. Every number is little-endian, and the blocks are one stream of bits.
#![cfg_attr(not(test), allow(dead_code, reason = "tools/packer uses the packing half"))]

const MAGIC: &[u8; 4] = b"VVP1";
const HEAD: usize = 17;
const BLOCK: usize = 4096;
const ORDER: usize = 12;
/// Bits of a predictor weight, with its sign.
const WEIGHT: u32 = 15;
/// Bits of a sample written as it is. The difference of two channels needs one more than a sample.
const RAW: u32 = 17;
/// Files beyond this size are not ours.
const LIMIT: usize = 256 << 20;

struct Reader<'a> {
    b: &'a [u8],
    at: usize,
    hold: u64,
    n: u32,
}
impl Reader<'_> {
    fn fill(&mut self) {
        while self.n <= 56 {
            // Past the end only zeros follow. The caller compares lengths, and the unary part has a limit.
            let v = self.b.get(self.at).copied().unwrap_or(0);
            self.at += 1;
            self.hold |= u64::from(v) << (56 - self.n);
            self.n += 8;
        }
    }
    fn bits(&mut self, n: u32) -> u32 {
        if n == 0 {
            return 0;
        }
        self.fill();
        let v = (self.hold >> (64 - n)) as u32;
        self.hold <<= n;
        self.n -= n;
        v
    }
    fn signed(&mut self, n: u32) -> i32 {
        ((self.bits(n) << (32 - n)) as i32) >> (32 - n)
    }
    fn rice(&mut self, k: u32) -> Option<i32> {
        let mut q = 0;
        loop {
            self.fill();
            let z = self.hold.leading_zeros().min(self.n);
            q += z;
            if z < self.n {
                self.hold = (self.hold << z) << 1;
                self.n -= z + 1;
                break;
            }
            self.hold = 0;
            self.n = 0;
            if self.at > self.b.len() + 16 {
                return None;
            }
        }
        let u = q.checked_shl(k)? | self.bits(k);
        Some(((u >> 1) as i32) ^ -((u & 1) as i32))
    }
}

fn number(b: &[u8], at: usize) -> Option<usize> {
    Some(u32::from_le_bytes(b.get(at..at + 4)?.try_into().ok()?) as usize)
}

/// The original file, or nothing when the data is damaged.
pub fn unpack(b: &[u8]) -> Option<Vec<u8>> {
    if b.get(..4)? != MAGIC {
        return None;
    }
    let (total, from, len) = (number(b, 4)?, number(b, 8)?, number(b, 12)?);
    let channels = usize::from(*b.get(16)?);
    if total > LIMIT || from.checked_add(len)? > total || !(1..=2).contains(&channels) || len % (2 * channels) != 0 {
        return None;
    }
    let around = total - len;
    let sides = b.get(HEAD..HEAD + around)?;
    let mut out = Vec::with_capacity(total);
    out.extend_from_slice(&sides[..from]);
    let mut r = Reader {
        b: &b[HEAD + around..],
        at: 0,
        hold: 0,
        n: 0,
    };
    let frames = len / (2 * channels);
    let mut block = [vec![0i32; BLOCK], vec![0i32; BLOCK]];
    let mut done = 0;
    while done < frames {
        let n = BLOCK.min(frames - done);
        let mix = if channels == 2 { r.bits(2) } else { 0 };
        for c in block.iter_mut().take(channels) {
            channel(&mut r, &mut c[..n])?;
        }
        let [a, b] = &mut block;
        for i in 0..n {
            let (l, right) = match mix {
                0 => (a[i], b[i]),
                1 => (a[i], a[i] - b[i]),
                2 => (a[i] + b[i], b[i]),
                _ => {
                    let m = (a[i] << 1) | (b[i] & 1);
                    ((m + b[i]) >> 1, (m - b[i]) >> 1)
                }
            };
            out.extend_from_slice(&(l as i16).to_le_bytes());
            if channels == 2 {
                out.extend_from_slice(&(right as i16).to_le_bytes());
            }
        }
        done += n;
    }
    out.extend_from_slice(&sides[from..]);
    (out.len() == total && r.at <= r.b.len() + 8).then_some(out)
}

fn channel(r: &mut Reader, s: &mut [i32]) -> Option<()> {
    let n = s.len();
    if r.bits(1) == 1 {
        s.fill(r.signed(RAW));
        return Some(());
    }
    let order = r.bits(4) as usize;
    if order > ORDER || order > n {
        return None;
    }
    let mut w = [0i32; ORDER];
    let mut shift = 0;
    if order > 0 {
        shift = r.bits(4);
        for v in w.iter_mut().take(order) {
            *v = r.signed(WEIGHT);
        }
    }
    for v in s.iter_mut().take(order) {
        *v = r.signed(RAW);
    }
    let parts = 1usize << r.bits(3);
    let mut at = order;
    for p in 0..parts {
        let end = part_end(n, parts, p).max(at);
        let k = r.bits(5);
        while at < end {
            let e = r.rice(k)?;
            s[at] = predict(&w[..order], &s[at - order..at], shift).wrapping_add(e);
            at += 1;
        }
    }
    Some(())
}
fn part_end(n: usize, parts: usize, p: usize) -> usize {
    n * (p + 1) / parts
}
/// `past` ends with the newest sample, and the first weight belongs to that one.
#[inline]
fn predict(w: &[i32], past: &[i32], shift: u32) -> i32 {
    let sum: i64 = w.iter().zip(past.iter().rev()).map(|(&a, &b)| i64::from(a) * i64::from(b)).sum();
    (sum >> shift) as i32
}

// Packing

#[derive(Default)]
struct Writer {
    out: Vec<u8>,
    hold: u64,
    n: u32,
}
impl Writer {
    fn bits(&mut self, v: u32, n: u32) {
        if n == 0 {
            return;
        }
        self.hold = (self.hold << n) | u64::from(v & (u32::MAX >> (32 - n)));
        self.n += n;
        while self.n >= 8 {
            self.n -= 8;
            self.out.push((self.hold >> self.n) as u8);
        }
    }
    fn rice(&mut self, e: i32, k: u32) {
        let u = zigzag(e);
        let mut q = u >> k;
        while q > 24 {
            self.bits(0, 24);
            q -= 24;
        }
        self.bits(1, q + 1);
        self.bits(u, k);
    }
}
fn zigzag(e: i32) -> u32 {
    ((e << 1) ^ (e >> 31)) as u32
}

/// Packs a wave file with 16-bit samples. Anything else is refused.
pub fn pack(b: &[u8]) -> Option<Vec<u8>> {
    if b.len() > LIMIT || b.get(..4)? != b"RIFF" || b.get(8..12)? != b"WAVE" {
        return None;
    }
    let (mut at, mut channels, mut data) = (12, 0, None);
    while data.is_none() {
        let n = number(b, at + 4)?;
        match b.get(at..at + 4)? {
            b"fmt " => {
                let f = b.get(at + 8..at + 24)?;
                if (f[0], f[14]) != (1, 16) {
                    return None;
                }
                channels = usize::from(f[2]);
            }
            b"data" => data = Some((at + 8, n)),
            _ => {}
        }
        at += 8 + n + (n & 1);
    }
    let (from, len) = data?;
    if !(1..=2).contains(&channels) || len % (2 * channels) != 0 || from + len > b.len() {
        return None;
    }
    let mut w = Writer::default();
    w.out.extend_from_slice(MAGIC);
    for v in [b.len(), from, len] {
        w.out.extend_from_slice(&(v as u32).to_le_bytes());
    }
    w.out.push(channels as u8);
    w.out.extend_from_slice(&b[..from]);
    w.out.extend_from_slice(&b[from + len..]);
    let samples: Vec<i32> = b[from..from + len]
        .as_chunks::<2>()
        .0
        .iter()
        .map(|v| i32::from(i16::from_le_bytes(*v)))
        .collect();
    for part in samples.chunks(BLOCK * channels) {
        if channels == 1 {
            put(&mut w, &plan(part));
            continue;
        }
        let l: Vec<i32> = part.iter().step_by(2).copied().collect();
        let r: Vec<i32> = part.iter().skip(1).step_by(2).copied().collect();
        let side: Vec<i32> = l.iter().zip(&r).map(|(a, b)| a - b).collect();
        let mid: Vec<i32> = l.iter().zip(&r).map(|(a, b)| (a + b) >> 1).collect();
        let [l, r, side, mid] = [plan(&l), plan(&r), plan(&side), plan(&mid)];
        let ways = [(&l, &r), (&l, &side), (&side, &r), (&mid, &side)];
        let best = (0..4).min_by_key(|&i| ways[i].0.cost + ways[i].1.cost)?;
        w.bits(best as u32, 2);
        put(&mut w, ways[best].0);
        put(&mut w, ways[best].1);
    }
    let spare = (8 - w.n) % 8;
    w.bits(0, spare);
    Some(w.out)
}

/// One channel of one block, ready to be written.
struct Plan {
    cost: u64,
    flat: Option<i32>,
    first: Vec<i32>,
    weights: Vec<i32>,
    shift: u32,
    rest: Vec<i32>,
    parts: u32,
    ks: Vec<u32>,
}
fn plan(s: &[i32]) -> Plan {
    if s.iter().all(|&v| v == s[0]) {
        return Plan {
            cost: 1 + u64::from(RAW),
            flat: Some(s[0]),
            first: vec![],
            weights: vec![],
            shift: 0,
            rest: vec![],
            parts: 0,
            ks: vec![],
        };
    }
    let mut best = with(s, vec![], 0);
    // Plain differences suit short or simple sounds, fitted weights suit music.
    for fixed in [&[1][..], &[2, -1], &[3, -3, 1]] {
        if s.len() > fixed.len() {
            let p = with(s, fixed.to_vec(), 0);
            if p.cost < best.cost {
                best = p;
            }
        }
    }
    if s.len() > 4 * ORDER {
        for order in [4, 8, ORDER] {
            if let Some((w, shift)) = fit(s, order) {
                let p = with(s, w, shift);
                if p.cost < best.cost {
                    best = p;
                }
            }
        }
    }
    best
}
fn with(s: &[i32], weights: Vec<i32>, shift: u32) -> Plan {
    let o = weights.len();
    let rest: Vec<i32> = (o..s.len())
        .map(|i| s[i].wrapping_sub(predict(&weights, &s[i - o..i], shift)))
        .collect();
    let mut found = (u64::MAX, 0, vec![]);
    for parts in 0..=6u32 {
        let n = 1usize << parts;
        let mut cost = 0;
        let mut ks = Vec::with_capacity(n);
        let mut at = o;
        for p in 0..n {
            let end = part_end(s.len(), n, p).max(at);
            let (k, c) = rice_for(&rest[at - o..end - o]);
            ks.push(k);
            cost += c + 5;
            at = end;
        }
        if cost < found.0 {
            found = (cost, parts, ks);
        }
    }
    let head = 1 + 4 + 3 + if o > 0 { 4 + o as u64 * u64::from(WEIGHT + RAW) } else { 0 };
    Plan {
        cost: found.0 + head,
        flat: None,
        first: s[..o].to_vec(),
        weights,
        shift,
        rest,
        parts: found.1,
        ks: found.2,
    }
}
fn rice_for(e: &[i32]) -> (u32, u64) {
    let sum: u64 = e.iter().map(|&v| u64::from(zigzag(v))).sum();
    let mean = sum / (e.len() as u64).max(1);
    let near = 63 - (mean | 1).leading_zeros();
    (near.saturating_sub(1)..=near + 1)
        .map(|k| (k, e.iter().map(|&v| u64::from(zigzag(v) >> k) + 1 + u64::from(k)).sum()))
        .min_by_key(|v| v.1)
        .unwrap_or((0, 0))
}
/// Weights that predict this block best, rounded to whole numbers.
fn fit(s: &[i32], order: usize) -> Option<(Vec<i32>, u32)> {
    let n = s.len() as f64;
    let x: Vec<f64> = s
        .iter()
        .enumerate()
        .map(|(i, &v)| {
            let t = 2.0 * (i as f64 + 0.5) / n - 1.0;
            f64::from(v) * (1.0 - t * t)
        })
        .collect();
    let auto: Vec<f64> = (0..=order).map(|lag| x[lag..].iter().zip(&x).map(|(a, b)| a * b).sum()).collect();
    let mut err = auto[0] * (1.0 + 1e-9);
    if err <= 0.0 {
        return None;
    }
    let mut w = vec![0f64; order];
    for i in 0..order {
        let k = (auto[i + 1] - (0..i).map(|j| w[j] * auto[i - j]).sum::<f64>()) / err;
        let was = w.clone();
        w[i] = k;
        for j in 0..i {
            w[j] = was[j] - k * was[i - 1 - j];
        }
        err *= 1.0 - k * k;
        if err <= 0.0 {
            return None;
        }
    }
    let most = w.iter().fold(0f64, |m, v| m.max(v.abs()));
    let top = f64::from((1 << (WEIGHT - 1)) - 1);
    let shift = (0..=15u32).rev().find(|&q| most * f64::from(1u32 << q) <= top)?;
    // The rounding error of one weight is carried into the next.
    let mut carry = 0.0;
    let whole = w
        .iter()
        .map(|v| {
            carry += v * f64::from(1u32 << shift);
            let q = carry.round().clamp(-top, top);
            carry -= q;
            q as i32
        })
        .collect();
    Some((whole, shift))
}
fn put(w: &mut Writer, p: &Plan) {
    if let Some(v) = p.flat {
        w.bits(1, 1);
        w.bits(v as u32, RAW);
        return;
    }
    w.bits(0, 1);
    let o = p.weights.len();
    w.bits(o as u32, 4);
    if o > 0 {
        w.bits(p.shift, 4);
        p.weights.iter().for_each(|&v| w.bits(v as u32, WEIGHT));
    }
    p.first.iter().for_each(|&v| w.bits(v as u32, RAW));
    w.bits(p.parts, 3);
    let n = o + p.rest.len();
    let mut at = o;
    for (i, &k) in p.ks.iter().enumerate() {
        let end = part_end(n, p.ks.len(), i).max(at);
        w.bits(k, 5);
        p.rest[at - o..end - o].iter().for_each(|&e| w.rice(e, k));
        at = end;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn wave(channels: u16, samples: &[i16], tail: &[u8]) -> Vec<u8> {
        let mut b = Vec::new();
        b.extend_from_slice(b"RIFF");
        b.extend_from_slice(&((36 + samples.len() * 2 + tail.len()) as u32).to_le_bytes());
        b.extend_from_slice(b"WAVEfmt \x10\0\0\0\x01\0");
        b.extend_from_slice(&channels.to_le_bytes());
        b.extend_from_slice(&48000u32.to_le_bytes());
        b.extend_from_slice(&(96000 * u32::from(channels)).to_le_bytes());
        b.extend_from_slice(&(2 * channels).to_le_bytes());
        b.extend_from_slice(b"\x10\0data");
        b.extend_from_slice(&((samples.len() * 2) as u32).to_le_bytes());
        samples.iter().for_each(|s| b.extend_from_slice(&s.to_le_bytes()));
        b.extend_from_slice(tail);
        b
    }
    fn noise(n: usize, seed: u32) -> Vec<i16> {
        let mut s = seed;
        (0..n)
            .map(|_| {
                s = s.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                (s >> 16) as i16
            })
            .collect()
    }
    fn same(b: &[u8]) -> usize {
        let p = pack(b).expect("packs");
        assert!(unpack(&p).as_deref() == Some(b), "{} bytes changed", b.len());
        p.len()
    }

    #[test]
    fn every_kind_of_sound_comes_back_exactly() {
        for channels in [1, 2] {
            for n in [0, 1, 2, 3, 13, 49, 4095, 4096, 4097, 20000] {
                let n = n * usize::from(channels);
                same(&wave(channels, &vec![0; n], b""));
                same(&wave(channels, &noise(n, 9), b"LIST\x04\0\0\0abcd"));
                let hard: Vec<i16> = (0..n).map(|i| if i / 7 % 2 == 0 { i16::MAX } else { i16::MIN }).collect();
                same(&wave(channels, &hard, b""));
                let click: Vec<i16> = (0..n).map(|i| if i % 3001 == 5 { i16::MIN } else { 1 }).collect();
                same(&wave(channels, &click, b""));
            }
        }
    }
    #[test]
    fn music_like_sound_becomes_much_smaller() {
        let s: Vec<i16> = (0..96000)
            .map(|i| {
                let t = f64::from(i / 2) / 48000.0;
                (9000.0 * (t * 1382.0).sin() + 4000.0 * (t * 2764.0 + f64::from(i % 2)).sin()) as i16
            })
            .collect();
        let b = wave(2, &s, b"");
        assert!(same(&b) * 4 < b.len());
    }
    #[test]
    fn damaged_data_never_stops_the_game() {
        let b = wave(2, &noise(9000, 4), b"");
        let p = pack(&b).unwrap();
        for n in [0, 3, 16, 17, 40, 70, p.len() / 2, p.len() - 9] {
            assert_eq!(unpack(&p[..n]), None, "cut at {n}");
        }
        for i in (0..p.len()).step_by(37) {
            let mut q = p.clone();
            q[i] ^= 0x5a;
            if let Some(v) = unpack(&q) {
                assert!(v.len() <= LIMIT);
            }
        }
        assert_eq!(unpack(b"VVP1"), None);
        assert_eq!(pack(b"RIFF"), None);
        assert_eq!(pack(&b[..40]), None);
    }
}
