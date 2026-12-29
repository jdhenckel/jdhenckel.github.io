import { Vec2 } from "./vec2.js";
import { Util } from "./util.js";

// The driver is the one that steers the car
export class Driver {
    // Driver cannot be created without a car.
    constructor(car) {
        this.car = car;
        this.currentRoad = null;
        this.offRoad = 0;          // how long this driver has been off any road (frames)
        this.maxAccel = 12;        // about .5g is typical (note 1g == 22 cubits/sec/sec)
        this.maxDecel = 50;        // about 1g is max brake decel
        this.maxVel = 60;          // cubits per sec (aka mph)
        this.maxVelOffRoad = 25;
        this.turnRate = .15;
        this.followTime = 2;       // seconds
        this.followDist = 16;      // cubits
        this.awareSet = new Set();
        this.lostRoad = true;      // true until a road is found; widens the search for one
    }

    // Restores a driver for the given car from saved data.
    static fromObject(data, car) {
        let d = new Driver(car);
        d.maxVel = Util.num(data, "maxVel", d.maxVel);
        return d;
    }

    // Used by JSON.stringify when saving.
    toJSON() {
        return { maxVel: this.maxVel };
    }

    // This is the MAIN function for the driver
    steer() {
        this.followTheRoad();
        this.lookAhead();
        this.reduceAwareList();
        this.car.neighborCount = this.awareSet.size;
        this.adjustMySpeed();
    }

    // follow a road to the end, and then pick a new road (private)
    followTheRoad() {
        let car = this.car;
        ++this.offRoad;
        if (car.isDragging) {
            this.currentRoad = null;
            return;
        }
        if (!this.currentRoad || this.currentRoad.isDead) this.pickAnotherRoad();
        let road = this.currentRoad;
        if (!road) {
            // no roads! drive in a circle
            car.angle = Util.sumAngles(car.angle, Util.random(0.01, 0.02));
            return;
        }
        let v = road.nearestPoint(car.pos);
        if (road.end.dist(v) < Math.min(road.len - 1, 20)) {
            this.currentRoad = null;
            return;
        }
        let d = v.dist(car.pos);
        if (d < 2) this.offRoad = 0;
        v = v.sub(car.pos);
        if (d < 20) {
            // blend steering toward the road with following its direction
            d /= 20;
            v = v.mult(d).add(road.direction.mult(1 - d));
        }
        this.turnToward(v);
    }

    // Add a car to the aware list, if it isn't already on it
    makeAware(c) {
        this.awareSet.add(c);
    }

    // Pick a random direction and look for cars and add them to the aware list (private)
    lookAhead() {
        let grid = app.grid;
        let radius = Math.trunc(this.stoppingDistance() * 2 * grid.invGap);
        let angle = this.car.angle + Util.random(-1, 1);
        for (let c of grid.getNeighborhood(this.car).ray(radius, angle)) this.makeAware(c);
    }

    // Picks a target speed from the terrain and the cars I'm aware of, then accelerates toward it (private)
    adjustMySpeed() {
        let car = this.car;
        // Set my default target speed based on terrain conditions.
        let targetSpeed = this.offRoad > 10 ? this.maxVelOffRoad : this.maxVel;
        let vel = car.velocity();
        let cardir = car.direction();

        // Look at all the cars that I am aware of, and decrease my targetSpeed as required.
        for (let c of this.awareSet) {
            let sep = c.pos.sub(car.pos);
            let cdir = c.direction();
            let d = sep.len();
            // Test if the other car is in front of me, and going the same direction
            if (cdir.dot(cardir) > .95 && sep.dot(cardir) > 0.95 * d) {
                if (d < Math.min(this.followTime * car.speed, this.followDist))
                    targetSpeed = Math.min(targetSpeed, c.speed - 2);
                else
                    targetSpeed = Math.min(targetSpeed, c.speed + 1);
                continue;
            }
            // Test if other car is going to collide with me
            let relVel = c.velocity().sub(vel);
            let relSpeed = relVel.len();
            if (relSpeed > 1) {
                let dir = relVel.div(relSpeed);
                let moveDist = -sep.dot(dir);
                let nearDist = dir.mult(moveDist).add(sep).len();
                // Test if direction is near parallel
                if (Math.abs(cdir.dot(cardir)) > .95 && nearDist > car.width + 1) continue;
                let minDist = 1 + car.width + Math.abs(Math.sin(Util.sumAngles(car.angle, -c.angle)) * (car.length * 2 - car.width) * .5);
                // if the other car is closer to the point of impact than I am, then I should yield.
                if (nearDist < minDist && cdir.add(cardir).dot(sep) > 0) targetSpeed = 0;
            }
        }
        targetSpeed = Math.max(targetSpeed, 0); // make sure not negative
        car.speed += Util.clamp(targetSpeed - car.speed, -this.maxDecel / app.fps, this.maxAccel / app.fps);
    }

    // Only keep awareness of cars that are in front of me and within my stopping distance (private)
    reduceAwareList() {
        let d = Math.max(this.stoppingDistance(), 20);
        let front = this.car.direction().mult(d * .9).add(this.car.pos);
        for (let c of this.awareSet)
            if (c.isDead || c.pos.sub(front).lenSq() > d * d) this.awareSet.delete(c);
    }

    // Return the best case scenario for stopping distance, given current speed
    stoppingDistance() {
        return this.car.speed * this.car.speed / (2 * this.maxDecel);
    }

    // For debugging: special cars show who they are aware of, their stopping circle and look-ahead ray.
    draw(ctx) {
        let car = this.car;
        if (!car.isSpecial) return;
        let d = this.stoppingDistance();
        let front = car.direction().mult(d * .9).add(car.pos);
        ctx.strokeStyle = Util.rgb(64, 98, 0);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let c of this.awareSet) {
            ctx.moveTo(car.pos.x, car.pos.y);
            ctx.lineTo(c.pos.x, c.pos.y);
        }
        ctx.moveTo(front.x + d, front.y);
        ctx.arc(front.x, front.y, d, 0, 2 * Math.PI);
        ctx.stroke();
        let grid = app.grid;
        grid.getNeighborhood(car).ray(Math.trunc(d * 2 * grid.invGap), car.angle).draw(ctx);
    }

    // Turns the car toward dir, limited by the turn rate (private)
    turnToward(dir) {
        let da = Util.sumAngles(dir.heading(), -this.car.angle);
        this.car.angle = Util.sumAngles(this.car.angle, Util.clamp(da, -this.turnRate, this.turnRate));
    }

    // Picks a random road whose start is near the car and not pointing backwards. When the
    // driver is lost the search radius doubles every frame it stays off road (private)
    pickAnotherRoad() {
        let car = this.car;
        let best = this.lostRoad ? 2 ** this.offRoad : 5;
        let seen = 0;
        let nearest = null;
        let cardir = car.direction();
        for (let r of app.roadList) {
            if (r === this.currentRoad) continue;
            let d = r.start.dist(car.pos);
            if (d <= best + 10 && cardir.dot(r.direction) > -0.9 && Util.random(seen + .99) < 1) {
                best = d;
                nearest = r;
                ++seen;
            }
        }
        this.lostRoad = !nearest;
        this.currentRoad = nearest;
    }
}
