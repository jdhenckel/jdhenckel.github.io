import { Vec2 } from "./vec2.js";
import { Util } from "./util.js";

// This is for efficiently finding pairs of nearby cars in 2D space.
// Note: the gap (spacing of the grid lines) should be between 2 and 5 car lengths
// Note: this uses a hash table, so there is no restriction on the size of the world.
export class Grid {
    // The gap is the spacing between the grid lines.
    constructor(gap) {
        this.gap = gap;
        this.invGap = 1 / gap;
        this.map = new Map();   // key -> {x, y, cars}
    }

    // Returns a unique number for each integer cell (x, y): the quadrant plus an
    // elegant pairing of |x|,|y| (see http://szudzik.com/ElegantPairing.pdf).
    static key(x, y) {
        let ax = Math.abs(x), ay = Math.abs(y);
        return (x < 0 ? 1 : 0) + (y < 0 ? 2 : 0) + 4 * (ax >= ay ? ax * ax + ax + ay : ay * ay + ax);
    }

    // Draws the grid lines near the origin, for reference.
    draw(ctx) {
        let m = 10, g = this.gap;
        ctx.strokeStyle = Util.rgb(90);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = -m + 0.5; i < m; ++i) {
            ctx.moveTo(i * g, -m * g);
            ctx.lineTo(i * g, m * g);
            ctx.moveTo(m * g, i * g);
            ctx.lineTo(-m * g, i * g);
        }
        ctx.stroke();
    }

    // Empties the grid. The map is rebuilt every frame, so empty cells never pile up.
    clear() {
        this.map.clear();
    }

    // Returns the integer cell coordinates containing pos.
    cellOf(pos) {
        return [Math.round(pos.x * this.invGap), Math.round(pos.y * this.invGap)];
    }

    // Adds a car to the grid.
    add(car) {
        let [x, y] = this.cellOf(car.pos);
        let k = Grid.key(x, y);
        let cell = this.map.get(k);
        if (!cell) this.map.set(k, cell = { x, y, cars: [] });
        cell.cars.push(car);
    }

    // Returns the list of cars in cell (x, y), or undefined if the cell is empty.
    cars(x, y) {
        return this.map.get(Grid.key(x, y))?.cars;
    }

    // Returns a Neighborhood centered on the car.
    getNeighborhood(car) {
        return new Neighborhood(this, car);
    }
}

// This combines many cell lists into a single iterable. No data is actually copied.
// It SKIPS over the car that owns the neighborhood.
export class Neighborhood {
    // Creates an empty neighborhood; while the car is dragged it also records cells for debugging.
    constructor(grid, car) {
        this.grid = grid;
        this.car = car;
        this.lists = [];
        this.debugList = car.isDragging ? [] : null;
    }

    // Collects the cells along a ray from the car, skipping the cells right next to it
    // (those are already covered by the collision test). radius is in grid cells.
    ray(radius, angle) {
        let [kx, ky] = this.grid.cellOf(this.car.pos);
        let dir = Vec2.fromAngle(angle);
        let a = Math.max(Math.abs(dir.x), Math.abs(dir.y));
        dir = dir.div(a);
        let x = 2.5 * dir.x, y = 2.5 * dir.y;
        for (let i = 2; i < radius * a; ++i) {
            this.addCell(kx + Math.trunc(x), ky + Math.trunc(y));
            x += dir.x;
            y += dir.y;
        }
        return this;
    }

    // Adds one cell to the neighborhood (private).
    addCell(x, y) {
        this.debugList?.push(new Vec2(this.grid.gap * x, this.grid.gap * y));
        let list = this.grid.cars(x, y);
        if (list) this.lists.push(list);
    }

    // Iterates over all cars in the neighborhood except the owner.
    *[Symbol.iterator]() {
        for (let list of this.lists)
            for (let c of list)
                if (c !== this.car) yield c;
    }

    // FOR DEBUG ONLY: shows the visited cells and the cars found.
    draw(ctx) {
        if (!this.debugList) return;
        ctx.strokeStyle = Util.rgb(200, 200, 0);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let v of this.debugList) {
            let x = v.x + Math.random() * 1.2, y = v.y + Math.random() * 1.2;
            ctx.moveTo(x + 1.5, y);
            ctx.arc(x, y, 1.5, 0, 2 * Math.PI);
        }
        for (let n of this) {
            ctx.moveTo(this.car.pos.x, this.car.pos.y);
            ctx.lineTo(n.pos.x, n.pos.y);
        }
        ctx.stroke();
    }
}
