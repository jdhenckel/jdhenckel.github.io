import { Vec2 } from "./vec2.js";
import { Util } from "./util.js";
import { Driver } from "./driver.js";

// these are the colors that match the cars in the image
// Note: paint = 0..5 { orange, red, gray, blue, yellow, green }
let carColor = [Util.rgb(255, 127, 0), Util.rgb(188, 16, 35), Util.rgb(166),
    Util.rgb(83, 150, 196), Util.rgb(252, 235, 74), Util.rgb(123, 171, 63)];

let carImage = new Image();
carImage.src = "data/cars.png";

// A car is a rectangle that moves forward along its angle. Its Driver does the steering.
export class Car {
    // Creates a car at pos; the driver is created along with it.
    constructor(pos, angle = 0, speed = 0, paint = 0, isSpecial = false) {
        this.pos = pos;
        this.angle = angle;
        this.speed = speed;
        this.accel = 0;
        this.damage = 0;
        this.paint = paint;
        this.width = 3.8;
        this.length = 9;
        this.isDragging = false;
        this.isSpecial = isSpecial;    // special cars draw their driver's debug info
        this.isDead = false;
        this.neighborCount = 0;
        this.driver = new Driver(this);
    }

    // Creates a car at (x, y) with a random heading, speed and color.
    static random(x, y, isSpecial) {
        return new Car(new Vec2(x, y), Util.random(6.28), 50 + Util.random(10), Math.floor(Util.random(6)), isSpecial);
    }

    // Restores a car from saved data.
    static fromObject(data) {
        let c = new Car(Util.vec(data, "pos"), Util.num(data, "angle", 0), Util.num(data, "speed", 0),
            Util.clamp(Math.trunc(Util.num(data, "paint", 0)), 0, carColor.length - 1));
        c.width = Util.num(data, "width", c.width);
        c.length = Util.num(data, "length", c.length);
        c.driver = Driver.fromObject(data?.driver, c);
        return c;
    }

    // Used by JSON.stringify when saving.
    toJSON() {
        let { pos, angle, speed, width, length, paint, driver } = this;
        return { pos, angle, speed, width, length, paint, driver };
    }

    // Draws the car with more detail the more we zoom in, then the driver's debug info.
    draw(ctx, zoom) {
        ctx.save();
        ctx.translate(this.pos.x, this.pos.y);
        ctx.rotate(this.angle);
        if (zoom < 5 || !carImage.complete) {
            ctx.fillStyle = carColor[this.paint];
            Car.rect(ctx, 0, this.length, this.width, 1);
            if (zoom > 2) {
                ctx.fillStyle = Util.rgb(120);  // color the wind shield
                Car.rect(ctx, this.length / 6, this.length / 5, this.width - .5, .5);
                if (this.paint < 2)
                    Car.rect(ctx, -1.5, this.length / 3.5, this.width - 1, 1); // rear window
            }
        }
        else {
            // each sprite in cars.png is 240x128 pixels, 2 columns by 3 rows
            let s = 0.045, sx = (this.paint % 2) * 280 + 40, sy = Math.floor(this.paint / 2) * 128 + 4;
            ctx.drawImage(carImage, sx, sy, 240, 128, -120 * s, -64 * s, 240 * s, 128 * s);
        }
        ctx.restore();
        this.driver.draw(ctx);
    }

    // Fills a rounded rectangle centered at (x, 0), like Processing's rectMode(CENTER) (private).
    static rect(ctx, x, w, h, r) {
        ctx.beginPath();
        ctx.roundRect(x - w / 2, -h / 2, w, h, r);
        ctx.fill();
    }

    // Unit vector the car is facing.
    direction() {
        return Vec2.fromAngle(this.angle);
    }

    // Velocity vector in cubits per second.
    velocity() {
        return Vec2.fromAngle(this.angle, this.speed);
    }

    // Advances the car by dt seconds, using the average speed over the step.
    stepTime(dt) {
        if (this.isDragging) {
            this.angle += .5 * dt;    // slowly spin whilst being dragged
        }
        else {
            let vbar = this.speed + this.accel * dt * 0.5;
            this.speed += this.accel * dt;
            this.accel = 0;
            this.pos = this.pos.add(Vec2.fromAngle(this.angle, vbar * dt));
        }
    }
}
