import { Vec2 } from "./vec2.js";
import { Road } from "./road.js";

// Preset road networks from the original sketch. Each entry is a list of [sx, sy, ex, ey].
export class Layouts {
    // Converts a preset into Road objects.
    static build(name) {
        return Layouts[name]().map(([sx, sy, ex, ey]) => new Road(new Vec2(sx, sy), new Vec2(ex, ey)));
    }

    // A loop with a couple of side roads.
    static one() {
        return [[0, 11, 150, 0], [150, 0, 150, 150], [150, 150, 0, 150], [0, 150, 0, 0],
            [0, 0, -100, 200], [0, 0, 0, -150], [-100, 200, 0, 150]];
    }

    // Four boxes made of two-lane roads.
    static fourBox() {
        let w = 150;
        return [[5, 5, -w, 5], [-w, -5, 5, -5], [w, 5, -5, 5], [-5, -5, w, -5],
            [5, -5, 5, w], [-5, w, -5, -5], [-5, 5, -5, -w], [5, -w, 5, 5],
            [w, -5, w, w], [w, w, -5, w], [5, w, -w, w], [-w, w, -w, -5],
            [-w, 5, -w, -w], [-w, -w, 5, -w], [-5, -w, w, -w], [w, -w, w, 5]];
    }

    // A figure eight with a crossing in the middle (the default).
    static eight() {
        let w = 150;
        return [[-w, 0, w, 0], [0, -w, 0, w], [w, 0, 0, -w], [0, w, -w, 0]];
    }

    // Two parallel roads going opposite ways.
    static merge() {
        let w = 150, x = 2;
        return [[x, x, -w, x], [-w, -x, x, -x]];
    }
}
