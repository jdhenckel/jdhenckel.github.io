// Immutable 2D vector that replaces Processing's PVector. Every method returns a new
// Vec2, which avoids the aliasing bugs that come from sharing a mutable PVector.
export class Vec2 {
    // Creates a vector from its components.
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    // Unit vector pointing at the given angle (radians, CCW from +x).
    static fromAngle(a, len = 1) {
        return new Vec2(Math.cos(a) * len, Math.sin(a) * len);
    }

    // Builds a vector from a plain {x, y} object, such as one parsed from JSON.
    static fromObject(data) {
        return new Vec2(Number(data?.x) || 0, Number(data?.y) || 0);
    }

    // Returns this + v.
    add(v) { return new Vec2(this.x + v.x, this.y + v.y); }

    // Returns this - v.
    sub(v) { return new Vec2(this.x - v.x, this.y - v.y); }

    // Returns this scaled by s.
    mult(s) { return new Vec2(this.x * s, this.y * s); }

    // Returns this divided by s.
    div(s) { return new Vec2(this.x / s, this.y / s); }

    // Dot product.
    dot(v) { return this.x * v.x + this.y * v.y; }

    // Length of the vector.
    len() { return Math.hypot(this.x, this.y); }

    // Squared length, cheaper than len() when only comparing distances.
    lenSq() { return this.x * this.x + this.y * this.y; }

    // Distance between two points.
    dist(v) { return Math.hypot(this.x - v.x, this.y - v.y); }

    // Unit vector in the same direction (or zero vector if this has no length).
    norm() {
        let l = this.len();
        return l > 0 ? this.div(l) : new Vec2();
    }

    // Returns this rotated by angle a (radians, CCW).
    rotate(a) {
        let c = Math.cos(a), s = Math.sin(a);
        return new Vec2(this.x * c - this.y * s, this.x * s + this.y * c);
    }

    // Returns this rotated 90 degrees CCW.
    perp() { return new Vec2(-this.y, this.x); }

    // Angle of this vector in radians.
    heading() { return Math.atan2(this.y, this.x); }

    // Used by JSON.stringify so vectors are saved as {x, y}.
    toJSON() { return { x: this.x, y: this.y }; }
}
