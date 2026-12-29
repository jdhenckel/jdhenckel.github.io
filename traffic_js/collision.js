// This tests all pairs of nearby cars; if they touch, increment damage and move apart.
export class Collision {
    // Tests each grid cell against itself and four of its neighbors, so every pair of
    // adjacent cells is visited exactly once.
    static resolve(grid) {
        for (let { x, y, cars } of grid.map.values()) {
            for (let i = 0; i < cars.length; ++i)
                for (let j = i + 1; j < cars.length; ++j)
                    Collision.test(cars[i], cars[j]);
            for (let [dx, dy] of [[-1, 1], [0, 1], [1, 1], [1, 0]]) {
                let other = grid.cars(x + dx, y + dy);
                if (other)
                    for (let a of cars)
                        for (let b of other) Collision.test(a, b);
            }
        }
    }

    // Makes the two drivers aware of each other, and pushes the cars apart if they overlap.
    static test(a, b) {
        a.driver.makeAware(b);
        b.driver.makeAware(a);
        let { dist, axis } = Collision.separatingAxis(a, b);
        if (dist < 0) {
            ++a.damage;
            ++b.damage;
            let kick = 0.35;    // set to 0.5 for max correction
            a.pos = a.pos.add(axis.mult(-dist * kick));
            b.pos = b.pos.add(axis.mult(dist * kick));
        }
    }

    // Returns the distance between A and B (negative, if overlap) and the separating
    // axis, a unit vector from B to A. Tests the 4 edge normals of the two rectangles.
    static separatingAxis(a, b) {
        let s = Math.abs(Math.sin(a.angle - b.angle));
        let c = Math.abs(Math.cos(a.angle - b.angle));
        let a0 = a.direction(), a1 = a0.perp();
        let b0 = b.direction(), b1 = b0.perp();
        let tests = [
            [a0, 0.5 * (b.length * c + b.width * s + a.length)],
            [a1, 0.5 * (b.length * s + b.width * c + a.width)],
            [b0, 0.5 * (a.length * c + a.width * s + b.length)],
            [b1, 0.5 * (a.length * s + a.width * c + b.width)],
        ];
        let sep = a.pos.sub(b.pos);
        let dist = -Infinity, axis = a0;
        for (let [ax, half] of tests) {
            let t = ax.dot(sep);
            if (t - half > dist) { dist = t - half; axis = ax; }
            if (-t - half > dist) { dist = -t - half; axis = ax.mult(-1); }
        }
        return { dist, axis };
    }
}
