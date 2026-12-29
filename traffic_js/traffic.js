/*
  Traffic Simulator -- Started Oct 2015, John and Quinn Henckel

  You can use any units you want, but I recommend a cubit, which is 18 inches,
  because conveniently 60 cubits per second is about 61 miles per hour.
*/
import { Vec2 } from "./vec2.js";
import { Util } from "./util.js";
import { Car } from "./car.js";
import { Road } from "./road.js";
import { Grid } from "./grid.js";
import { Collision } from "./collision.js";
import { Layouts } from "./layouts.js";
import { Input } from "./input.js";
import { Hud } from "./hud.js";

// The whole simulation: owns the cars, roads, view, and the frame loop.
export class Traffic {
    // Sets up the canvas, the input handlers and the initial scene.
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        this.carList = [];
        this.roadList = [];
        this.grid = new Grid(20);
        this.fps = 60;
        this.prevTime = 0;
        this.pause = false;
        this.singleStep = false;
        this.inputMode = 0;    // 1=car, 2=road
        this.stepCounter = 0;
        this.debugLines = [];
        this.resetView();
        this.viewZoom = 2;
        this.input = new Input(canvas);
        this.hud = new Hud();
        this.resize();
        addEventListener("resize", () => this.resize());
        this.load();
    }

    // Matches the canvas to the window, using device pixels so lines stay sharp.
    resize() {
        let dpr = devicePixelRatio;
        this.width = innerWidth;
        this.height = innerHeight;
        this.canvas.width = Math.round(this.width * dpr);
        this.canvas.height = Math.round(this.height * dpr);
    }

    // Puts the view back at the origin, unrotated.
    resetView() {
        this.viewCenter = new Vec2();
        this.viewAngle = 0;
        this.viewZoom = 1;
    }

    // make a bunch of cars and roads
    load() {
        Util.randomSeed(5);
        for (let i = 0; i < 30; ++i) this.carList.push(Car.random(Util.random(-200, 200), Util.random(-200, 200), false));
        this.roadList = Layouts.build("eight");
    }

    // Starts the animation loop.
    start() {
        let loop = t => {
            this.frame(t);
            requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
    }

    // One frame: update the simulation, then render it. Each section is timed for the HUD.
    frame(time) {
        let hud = this.hud;
        if (!this.pause) ++this.stepCounter;
        hud.markBegin(Math.max(1, this.width - 150));
        this.input.lookAtKeys();
        this.populateGrid();            hud.mark("grid");
        Collision.resolve(this.grid);   hud.mark("collide");
        this.steerCars();               hud.mark("steer");
        this.stepTime(time);            hud.mark("step");
        this.beginRender();
        this.drawRoads();               hud.mark("roads");
        this.drawCars();                hud.mark("cars");
        this.endRender();
    }

    // Puts every car into its grid cell, for fast neighbor lookups.
    populateGrid() {
        this.grid.clear();
        for (let c of this.carList) this.grid.add(c);
    }

    // Lets every driver steer and pick a speed.
    steerCars() {
        if (!this.pause) for (let c of this.carList) c.driver.steer();
    }

    // Moves the cars. The step is 1/fps where fps is smoothed, so motion is real time but steady.
    stepTime(time) {
        let dt = (time - this.prevTime) / 1000;
        this.prevTime = time;
        // smooth out the fps (ignoring gaps, like when the tab was hidden)
        if (dt > 0 && dt < 0.5) this.fps = this.fps * .99 + .01 / dt;
        if (!this.pause) for (let c of this.carList) c.stepTime(1 / this.fps);
    }

    // Clears to grass and sets up the world transform, with the y axis pointing up.
    beginRender() {
        let ctx = this.ctx, dpr = devicePixelRatio;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = Util.rgb(43, 64, 0);       // COLOR OF THE GRASS
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.translate(.5 * this.width, .5 * this.height);
        ctx.rotate(this.viewAngle);
        ctx.scale(this.viewZoom, -this.viewZoom);   // flip y axis
        ctx.translate(this.viewCenter.x, this.viewCenter.y);
    }

    // Draws the grid and the roads.
    drawRoads() {
        this.grid.draw(this.ctx);
        for (let r of this.roadList) r.draw(this.ctx, this.inputMode === 2);
    }

    // Draws only the cars that are inside the window.
    drawCars() {
        let e = 6 * this.viewZoom;  // radius of a typical car in pixels
        let a = this.viewToWorld(-e, -e); // top left corner of the viewport
        let b = this.viewToWorld(this.width + e, -e);
        let c = this.viewToWorld(this.width + e, this.height + e);
        let d = this.viewToWorld(-e, this.height + e);
        for (let car of this.carList)
            if (Util.isInsideRectangle(car.pos, a, b, c, d)) car.draw(this.ctx, this.viewZoom);
    }

    // Draws the debug lines and the HUD, and finishes a single step.
    endRender() {
        let ctx = this.ctx;
        ctx.strokeStyle = Util.rgb(0, 0, 255);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let [p, q] of this.debugLines) {
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
        }
        ctx.stroke();
        this.debugLines = [];
        ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
        this.hud.draw(ctx, this);
        if (this.singleStep) this.pause = true;
    }

    // anywhere in the program you can use this to add lines (in world space) for one frame
    addDebugLine(a, b) {
        this.debugLines.push([a, b]);
    }

    // this takes a pixel on the window (origin top left) and maps it to world space
    viewToWorld(x, y) {
        let v = new Vec2(x - .5 * this.width, y - .5 * this.height).rotate(-this.viewAngle);
        return new Vec2(v.x / this.viewZoom, v.y / -this.viewZoom).sub(this.viewCenter);
    }

    // Moves the view so that the world point "world" appears under screen pixel (x, y).
    // Used to pan and to zoom or rotate about a point.
    anchorView(world, x, y) {
        this.viewCenter = this.viewCenter.add(this.viewToWorld(x, y).sub(world));
    }

    // Average number of cars each driver is aware of.
    aveNeighborCount() {
        let n = this.carList.length;
        return n ? this.carList.reduce((t, c) => t + c.neighborCount, 0) / n : 0;
    }

    // return the car nearest to pos (and nearer than dist) or null if none are near
    nearbyCar(pos, dist) {
        let best = null;
        for (let c of this.carList) {
            let d = c.pos.dist(pos);
            if (d < dist) { dist = d; best = c; }
        }
        return best;
    }

    // return the road nearest to pos (and nearer than dist) or null if none are near
    nearbyRoad(pos, dist) {
        let best = null;
        for (let r of this.roadList) {
            let d = r.nearestPoint(pos).dist(pos);
            if (d < dist) { dist = d; best = r; }
        }
        return best;
    }

    // snaps pos to any road start that is nearby (ignoring the road "except")
    nearbyRoadStart(pos, dist, except = null) {
        let best = pos;
        for (let r of this.roadList) {
            let d = r.start.dist(pos);
            if (r !== except && d < dist) { dist = d; best = r.start; }
        }
        return best;
    }

    // snaps pos to any road end point that is nearby
    nearbyRoadEnd(pos, dist) {
        let best = pos;
        for (let r of this.roadList) {
            let end = r.end, d = end.dist(pos);
            if (d < dist) { dist = d; best = end; }
        }
        return best;
    }

    // Deletes a car; isDead tells the other drivers to forget it.
    removeCar(car) {
        car.isDead = true;
        this.carList.splice(this.carList.indexOf(car), 1);
        if (this.input.chaseCar === car) this.input.chaseCar = null;
    }

    // Deletes a road; isDead tells the drivers on it to pick another.
    removeRoad(road) {
        road.isDead = true;
        this.roadList.splice(this.roadList.indexOf(road), 1);
    }

    // Used by JSON.stringify to save the whole simulation.
    toJSON() {
        let { viewCenter, viewAngle, viewZoom, carList, roadList } = this;
        return { viewCenter, viewAngle, viewZoom, carList, roadList };
    }

    // Replaces the simulation with saved data. Missing parts are kept as they are.
    loadObject(data) {
        if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error("not a traffic file");
        this.viewCenter = Util.vec(data, "viewCenter", this.viewCenter);
        this.viewAngle = Util.num(data, "viewAngle", this.viewAngle);
        this.viewZoom = Util.num(data, "viewZoom", this.viewZoom) || 1;
        if (Array.isArray(data.carList)) {
            for (let c of this.carList) c.isDead = true;
            this.carList = data.carList.map(Car.fromObject);
            this.input.chaseCar = this.input.drug = null;
        }
        if (Array.isArray(data.roadList)) {
            for (let r of this.roadList) r.isDead = true;
            this.roadList = data.roadList.map(Road.fromObject);
        }
    }

    // Saves the current state to a JSON file in the browser's downloads.
    download() {
        let blob = new Blob([Util.toJsonText(this)], { type: "application/json" });
        let a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `traffic_${new Date().toISOString().slice(0, 19).replace(/[T:]/g, "_")}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        this.hud.flash(`Downloaded ${a.download}`);
    }

    // Lets the user pick a JSON file and loads it. Pauses while the dialog is open.
    async upload() {
        let savedPause = this.pause;
        this.pause = true;
        try {
            let input = document.createElement("input");
            input.type = "file";
            input.accept = ".json,application/json";
            let file = await new Promise(resolve => {
                input.onchange = () => resolve(input.files[0]);
                input.oncancel = () => resolve(null);
                input.click();
            });
            if (file) {
                this.loadObject(JSON.parse(await file.text()));
                this.hud.flash(`Loaded ${file.name}`);
            }
        }
        catch (err) {
            this.hud.flash(`Could not load file: ${err.message}`);
        }
        this.pause = savedPause;
    }
}
