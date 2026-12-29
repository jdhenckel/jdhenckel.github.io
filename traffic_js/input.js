import { Vec2 } from "./vec2.js";
import { Util } from "./util.js";
import { Car } from "./car.js";
import { Road } from "./road.js";

// These are all the input related functions.
// Keys are read two ways: a fresh key press is used for switches, like mode and pause,
// while the set of held keys is used every frame for smooth controls, like zoom and pan.
export class Input {
    // Attaches the keyboard, mouse and touch handlers.
    constructor(canvas) {
        this.keys = new Set();          // keys currently held down
        this.mouse = new Vec2();        // mouse position in screen pixels
        this.mouseDown = new Vec2();    // world position of the last click
        this.mouseButton = 0;           // 0 = left, 1 = middle, 2 = right
        this.mouseDragCounter = 0;
        this.drug = null;               // the car or road being dragged
        this.chaseCar = null;
        this.touches = new Map();       // pointerId -> screen position, for at most two touches
        this.anchorId = null;           // the first touch; zoom and rotate happen about it
        this.anchorWorld = null;        // the world point held under the anchor touch
        addEventListener("keydown", e => this.keyPressed(e));
        addEventListener("keyup", e => this.keys.delete(Input.keyName(e)));
        addEventListener("blur", () => this.keys.clear());   // avoid stuck keys after alt-tab
        canvas.addEventListener("pointerdown", e => this.mousePressed(e));
        canvas.addEventListener("pointermove", e => this.mouseMoved(e));
        canvas.addEventListener("pointerup", e => this.mouseReleased(e));
        canvas.addEventListener("pointercancel", e => this.touchEnd(e));
        canvas.addEventListener("wheel", e => this.mouseWheel(e), { passive: false });
        canvas.addEventListener("contextmenu", e => e.preventDefault());
    }

    // Normalizes a key event to a lowercase name, so Shift+W pans the same as W (private).
    static keyName(e) {
        return e.key.length === 1 ? e.key.toLowerCase() : e.key;
    }

    // This is called once per frame to apply the held keys to the view.
    lookAtKeys() {
        let panRate = -5 / app.viewZoom;
        let zoomRate = 1.01;
        let turnRate = .01;
        let move = new Vec2();
        for (let k of this.keys) {
            switch (k) {
                case "a": move = move.add(new Vec2(-panRate, 0)); break;
                case "s": move = move.add(new Vec2(0, -panRate)); break;
                case "d": move = move.add(new Vec2(panRate, 0)); break;
                case "w": move = move.add(new Vec2(0, panRate)); break;
                case "ArrowUp": app.viewZoom *= zoomRate; break;
                case "ArrowDown": app.viewZoom /= zoomRate; break;
                case "ArrowLeft": app.viewAngle = Util.sumAngles(app.viewAngle, turnRate); break;
                case "ArrowRight": app.viewAngle = Util.sumAngles(app.viewAngle, -turnRate); break;
                case "r": app.resetView(); break;
            }
        }
        app.viewCenter = app.viewCenter.add(move.rotate(app.viewAngle));
        let c = this.chaseCar;
        if (c) this.chaseView(c.velocity().div(app.fps / 12).add(c.pos), Util.sumAngles(c.angle, -Math.PI / 2));
    }

    // Handles one-shot key commands, and remembers held keys (private).
    keyPressed(e) {
        let k = Input.keyName(e);
        if (e.ctrlKey || e.metaKey) {
            if (k === "s") app.download();
            else if (k === "o") app.upload();
            else return;
            e.preventDefault();
            return;
        }
        if (k.startsWith("Arrow") || k === " ") e.preventDefault();
        this.keys.add(k);
        if (e.repeat) return;
        switch (k) {
            case " ": app.singleStep = false; app.pause = !app.pause; break;
            case "z": app.singleStep = true; app.pause = false; break;
            case "c": app.inputMode = app.inputMode === 1 ? 0 : 1; break;
            case "v": app.inputMode = app.inputMode === 2 ? 0 : 2; break;
            case "x": this.toggleChaseMode(); break;
            case "h": app.hud.toggle(); break;
            case "1": app.upload(); break;
            case "2": app.download(); break;
            case "Escape": app.inputMode = 0; this.chaseCar = null; break;
        }
    }

    // TOGGLE the chase mode, picking the car nearest the mouse (private).
    toggleChaseMode() {
        if (this.chaseCar) {
            this.chaseCar = null;
            return;
        }
        this.chaseCar = app.nearbyCar(app.viewToWorld(this.mouse.x, this.mouse.y), 100);
        if (this.chaseCar) this.chaseCar.isSpecial = true;
    }

    // Gradually change the view center and angle to match inputs (private).
    chaseView(pos, angle) {
        app.viewCenter = app.viewCenter.add(pos.add(app.viewCenter).mult(-.1));
        app.viewAngle += Util.sumAngles(angle, -app.viewAngle) * app.viewZoom / 100;
    }

    // Zooms in or out, keeping the world point under the mouse fixed (private).
    mouseWheel(e) {
        e.preventDefault();
        let before = app.viewToWorld(e.offsetX, e.offsetY);
        app.viewZoom *= 1.03 ** (-e.deltaY / 100);
        app.anchorView(before, e.offsetX, e.offsetY);
    }

    // Remembers where and with which button the drag started (private).
    mousePressed(e) {
        e.target.setPointerCapture(e.pointerId);
        if (e.pointerType === "touch") return this.touchStart(e);
        this.mouse = new Vec2(e.offsetX, e.offsetY);
        this.mouseDown = app.viewToWorld(e.offsetX, e.offsetY);
        this.mouseButton = e.button;
        this.mouseDragCounter = 0;
    }

    // Tracks the mouse, and drags when a button is held. Dragging pans the view in normal
    // mode, with the middle button, or in car mode when no car was grabbed (private).
    mouseMoved(e) {
        if (e.pointerType === "touch") return this.touchMove(e);
        let prev = this.mouse;
        this.mouse = new Vec2(e.offsetX, e.offsetY);
        if (!e.buttons) return;
        ++this.mouseDragCounter;
        if (app.inputMode === 0 || this.mouseButton === 1) this.pan(prev);
        else if (app.inputMode === 1) this.dragCar(prev);
        else if (app.inputMode === 2) this.dragRoad();
    }

    // Moves the view so the world point that was under prev is now under the mouse (private).
    pan(prev) {
        this.chaseCar = null;
        app.anchorView(app.viewToWorld(prev.x, prev.y), this.mouse.x, this.mouse.y);
    }

    // Ends a click or drag (private).
    mouseReleased(e) {
        if (e.pointerType === "touch") return this.touchEnd(e);
        this.mouse = new Vec2(e.offsetX, e.offsetY);
        if (app.inputMode === 1) this.dropCar();
        if (app.inputMode === 2) this.dropRoad();
        this.drug = null;
    }

    // Depending on the situation this may add, delete, or release a car (private).
    dropCar() {
        let pos = app.viewToWorld(this.mouse.x, this.mouse.y);
        if (this.mouseDragCounter === 0) {
            if (this.mouseButton === 0) {
                // add a new car
                app.carList.push(Car.random(pos.x, pos.y, Util.random(4) < 1));
            }
            else if (this.mouseButton === 2) {
                // delete nearby car
                let c = app.nearbyCar(pos, 30);
                if (c) app.removeCar(c);
            }
        }
        else if (this.drug) {
            // stop dragging the car
            this.drug.isDragging = false;
        }
    }

    // Start dragging a car, or keep dragging it, or pan if no car was grabbed (private).
    dragCar(prev) {
        let pos = app.viewToWorld(this.mouse.x, this.mouse.y);
        if (this.mouseDragCounter === 1) {
            this.drug = app.nearbyCar(pos, 30);
            if (this.drug) {
                // set flag on car so it can be dragged
                this.drug.isDragging = true;
                this.drug.isSpecial = true;
            }
        }
        else if (this.drug) {
            // drag the car to the mouse
            this.drug.pos = pos;
        }
        if (!this.drug) this.pan(prev);
    }

    // Depending on the situation add or delete a road (private).
    dropRoad() {
        let pos = app.viewToWorld(this.mouse.x, this.mouse.y);
        if (this.mouseDragCounter !== 0) return;
        if (this.mouseButton === 0) {
            // make a new road connected to the end of the last one
            let last = app.roadList.at(-1);
            if (last) app.roadList.push(new Road(last.end, app.nearbyRoadStart(pos, 5)));
        }
        else if (this.mouseButton === 2) {
            // delete nearby road
            let r = app.nearbyRoad(pos, 30);
            if (r) app.removeRoad(r);
        }
    }

    // Start dragging a new road, or keep dragging its end. Left drag snaps to road ends (private).
    dragRoad() {
        let pos = app.viewToWorld(this.mouse.x, this.mouse.y);
        let snap = this.mouseButton === 0 ? 5 : 0;
        if (this.mouseDragCounter === 1) {
            this.drug = new Road(app.nearbyRoadEnd(this.mouseDown, snap), app.nearbyRoadStart(pos, snap));
            app.roadList.push(this.drug);
        }
        else if (this.drug) {
            // drag the end of the road to the pos (never snapping onto its own start)
            this.drug.setEnd(app.nearbyRoadStart(pos, snap, this.drug));
        }
    }

    // A new touch: the first one becomes the anchor, the second one zooms and rotates.
    // Further touches are ignored (private).
    touchStart(e) {
        let p = new Vec2(e.offsetX, e.offsetY);
        if (this.anchorId === null) {
            this.touches.clear();
            this.anchorId = e.pointerId;
            this.anchorWorld = app.viewToWorld(p.x, p.y);
            this.chaseCar = null;
        }
        else if (this.touches.size >= 2) return;
        this.touches.set(e.pointerId, p);
    }

    // Keeps the anchor's world point under the anchor touch, and zooms and rotates by how
    // the line from the anchor to the second touch changed length and angle (private).
    touchMove(e) {
        if (!this.touches.has(e.pointerId)) return;
        let second = [...this.touches.keys()].find(id => id !== this.anchorId);
        let before = second === undefined ? null : this.touches.get(second).sub(this.touches.get(this.anchorId));
        this.touches.set(e.pointerId, new Vec2(e.offsetX, e.offsetY));
        let a = this.touches.get(this.anchorId);
        if (before) {
            let after = this.touches.get(second).sub(a);
            // skip when the touches nearly coincide, where the ratio and angle are unstable
            if (before.len() > 10 && after.len() > 10) {
                app.viewZoom *= after.len() / before.len();
                app.viewAngle = Util.sumAngles(app.viewAngle, after.heading() - before.heading());
            }
        }
        app.anchorView(this.anchorWorld, a.x, a.y);
    }

    // Lifting the anchor cancels all touches, so a new first touch is needed to continue.
    // Lifting the second touch just stops zooming and rotating (private).
    touchEnd(e) {
        if (e.pointerId === this.anchorId) {
            this.touches.clear();
            this.anchorId = null;
        }
        else this.touches.delete(e.pointerId);
    }
}
