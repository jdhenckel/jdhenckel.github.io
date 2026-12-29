import { Vec2 } from "./vec2.js";

// some misc utilities
export class Util {
    static seed = 1;

    // Seeds the random generator, so the initial scene is the same on every run
    // (Math.random cannot be seeded, so this uses a tiny mulberry32 generator).
    static randomSeed(n) {
        Util.seed = n >>> 0;
    }

    // Same as Processing random(): random(hi) gives [0, hi), random(lo, hi) gives [lo, hi).
    static random(lo, hi) {
        if (hi === undefined) [lo, hi] = [0, lo];
        let t = Util.seed = (Util.seed + 0x6D2B79F5) >>> 0;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return lo + (hi - lo) * (((t ^ (t >>> 14)) >>> 0) / 4294967296);
    }

    // Converts a number to a string, rounded to about three significant digits.
    static toStr(x) {
        let s = String(x);
        if (s.includes("e") || !s.includes(".")) return s;
        let i = 0;
        while (i < s.length && "-0.".includes(s[i])) ++i;
        return s.substring(0, Math.min(s.length, Math.max(s.indexOf(".") + 4, i + 3)));
    }

    // return a + b, wrapped into the range -PI..PI
    static sumAngles(a, b) {
        let c = a + b;
        while (c > Math.PI) c -= 2 * Math.PI;
        while (c < -Math.PI) c += 2 * Math.PI;
        return c;
    }

    // test if v is inside. the corners must be a,b,c,d clockwise order
    static isInsideRectangle(v, a, b, c, d) {
        return Util.isCW(v, a, b) && Util.isCW(v, b, c) && Util.isCW(v, c, d) && Util.isCW(v, d, a);
    }

    // Returns true if the triangle {a,b,c} is clockwise (right handed)
    static isCW(a, b, c) {
        return (c.x - a.x) * (a.y - b.y) - (c.y - a.y) * (a.x - b.x) <= 0;
    }

    // Clamps x to the range lo..hi.
    static clamp(x, lo, hi) {
        return Math.max(lo, Math.min(x, hi));
    }

    // Builds a CSS color from Processing-style arguments: gray, or r,g,b.
    static rgb(r, g = r, b = r) {
        return `rgb(${r},${g},${b})`;
    }

    // returns 12 colors of the rainbow, 0=red, 4=green, 8=blue (12 is white)
    static rainbow(n) {
        let t = [51, 0, 0, 0, 51, 102, 153, 204, 255, 204, 153, 102, 51, 0, 0, 0, 51, 102, 153, 204];
        if (n === 12) return Util.rgb(255);
        let m = Math.abs(n) % 12;
        return Util.rgb(t[m + 8], t[m + 4], t[m]);
    }

    // Reads a {x, y} vector field from saved data, or returns the fallback.
    static vec(data, name, fallback = new Vec2()) {
        return data?.[name] ? Vec2.fromObject(data[name]) : fallback;
    }

    // Formats data as indented JSON, but keeps small flat objects like vectors on one line.
    static toJsonText(data) {
        return JSON.stringify(data, null, 2).replace(
            /\{\n\s*("[^"]+": [^\s{}\[\],]+(?:,\n\s*"[^"]+": [^\s{}\[\],]+)*)\n\s*\}/g,
            (m, body) => `{ ${body.replace(/,\n\s*/g, ", ")} }`);
    }

    // Reads a finite number from saved data, or returns the fallback.
    static num(data, name, fallback) {
        let x = Number(data?.[name]);
        return Number.isFinite(x) ? x : fallback;
    }
}
