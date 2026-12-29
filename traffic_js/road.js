import { Vec2 } from "./vec2.js";
import { Util } from "./util.js";

// A straight one-way road segment. Cars drive from start toward end.
export class Road {
    // Creates a road from start to end (both Vec2).
    constructor(start, end) {
        this.start = start;
        this.speedLimit = 0;
        this.damage = 0;
        this.usage = 0;
        this.isDead = false;
        this.setEnd(end);
    }

    // Restores a road from saved data.
    // Direction and length are restored exactly (not recomputed) so save/load doesn't drift.
    static fromObject(data) {
        let start = Util.vec(data, "start");
        let dir = Util.vec(data, "direction", new Vec2(1, 0));
        let len = Math.max(2, Util.num(data, "len", 2));
        let r = new Road(start, start.add(dir.mult(len)));
        if (Math.abs(dir.len() - 1) < 1e-6) [r.direction, r.len] = [dir, len];
        r.speedLimit = Util.num(data, "speedLimit", 0);
        r.damage = Util.num(data, "damage", 0);
        return r;
    }

    // Used by JSON.stringify when saving.
    toJSON() {
        let { start, direction, len, speedLimit, damage } = this;
        return { start, direction, len, speedLimit, damage };
    }

    // Draws the road, plus a direction arrow when in road edit mode.
    draw(ctx, showArrows) {
        let end = this.end;
        ctx.strokeStyle = Util.rgb(30);    // COLOR OF THE ROAD
        ctx.lineWidth = 9;                  // WIDTH OF THE ROAD
        ctx.beginPath();
        ctx.moveTo(this.start.x, this.start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        if (showArrows) {
            // in ROAD mode, draw arrows
            let dir = this.direction;
            let d = Math.min(20, this.len / 2);
            let m = dir.mult((this.len + d) / 2).add(this.start);
            let n = dir.mult(3);
            ctx.strokeStyle = Util.rgb(255, 255, 0);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(m.x - dir.x * d, m.y - dir.y * d);
            ctx.lineTo(m.x, m.y);
            ctx.lineTo(m.x - n.x - n.y, m.y - n.y + n.x);
            ctx.moveTo(m.x, m.y);
            ctx.lineTo(m.x - n.x + n.y, m.y - n.y - n.x);
            ctx.stroke();
        }
    }

    // returns the nearest point on the road to given point
    nearestPoint(pos) {
        let d = this.direction.dot(pos.sub(this.start));
        return this.direction.mult(Util.clamp(d, 0, this.len)).add(this.start);
    }

    // gets the road end
    get end() {
        return this.start.add(this.direction.mult(this.len));
    }

    // sets the road end; a zero length road gets a random direction
    setEnd(end) {
        let d = end.sub(this.start);
        this.len = d.len();
        this.direction = this.len > 1e-6 ? d.div(this.len) : Vec2.fromAngle(Util.random(6.28));
        this.len = Math.max(2, this.len);      // MINIMUM ROAD LEN
    }
}
