import { Util } from "./util.js";

// The heads-up display: status text, key help, timing graph, and short messages.
// hud bit 1 shows the timing averages (and the bar graph when text is off), bit 2 shows the text.
export class Hud {
    // Creates the HUD with both text and timing shown.
    constructor() {
        this.mode = 3;
        this.frames = [];       // per frame list of section durations in ms
        this.labels = [];
        this.current = null;
        this.lastMark = 0;
        this.message = "";
        this.messageTime = 0;
    }

    // Steps through the 4 display modes.
    toggle() {
        this.mode = (this.mode + 1) & 3;
    }

    // Starts timing a new frame. Keeps only as many frames as fit across the screen.
    markBegin(maxFrames) {
        if (this.current) this.frames.push(this.current);
        while (this.frames.length > maxFrames) this.frames.shift();
        this.current = [];
        this.lastMark = performance.now();
    }

    // Records how long the section named label took since the previous mark.
    mark(label) {
        let t = performance.now();
        this.labels[this.current.length] = label;
        this.current.push(t - this.lastMark);
        this.lastMark = t;
    }

    // Shows a message on screen for a few seconds.
    flash(text) {
        this.message = text;
        this.messageTime = performance.now();
    }

    // Draws the HUD in screen pixels.
    draw(ctx, app) {
        let { width, height } = app;
        ctx.font = "12px system-ui, sans-serif";
        ctx.textBaseline = "alphabetic";
        if (this.mode & 1) this.drawMarks(ctx, height, this.mode === 1);
        if (performance.now() - this.messageTime < 4000) {
            ctx.fillStyle = Util.rgb(255, 255, 160);
            ctx.textAlign = "center";
            ctx.fillText(this.message, width / 2, height * 0.1 + 20);
        }
        if (!(this.mode & 2)) return;
        ctx.fillStyle = Util.rgb(200);
        ctx.textAlign = "center";
        if (app.inputMode === 1) ctx.fillText("CAR EDIT MODE", width / 2, height * 0.1);
        if (app.inputMode === 2) ctx.fillText("ROAD EDIT MODE", width / 2, height * 0.1);
        let lines = [
            `num cars = ${app.carList.length}`,
            `ave neighbor count = ${Util.toStr(app.aveNeighborCount())}`,
            `num roads = ${app.roadList.length}`,
            `fps = ${Util.toStr(app.fps)}${app.pause ? " PAUSE" : ""}`,
            `zoom = ${Util.toStr(app.viewZoom)}`,
            `center = (${Util.toStr(app.viewCenter.x)}, ${Util.toStr(app.viewCenter.y)})`,
            `keys: ${[...app.input.keys].join(", ")}`,
            `pause = ${app.pause}`,
            `mode = ${["normal", "CAR", "ROAD"][app.inputMode]}`,
            `click = (${Util.toStr(app.input.mouseDown.x)}, ${Util.toStr(app.input.mouseDown.y)})`,
        ];
        ctx.textAlign = "left";
        lines.forEach((s, i) => ctx.fillText(s, 10, 35 + i * 15));
        let help = [
            "Move: W A S D    Rotate / Zoom: arrows, wheel",
            "Pause: Space    Step: Z    Recenter: R",
            "Edit cars: C    Edit roads: V    Chase car: X",
            "Left click: add    Right click: delete    Drag: move car / draw road",
            "Drag or middle drag: pan    Touch: 1 finger pans, 2nd finger zooms / rotates",
            "Load: 1 or Ctrl+O    Download: 2 or Ctrl+S    HUD: H",
        ];
        ctx.textAlign = "right";
        help.forEach((s, i) => ctx.fillText(s, width - 10, 20 + i * 15));
    }

    // Draws the averages of each timed section, and optionally a stacked bar per frame
    // where the height h equals one 60 Hz frame (private).
    drawMarks(ctx, height, bars) {
        let frames = this.frames;
        if (!frames.length) return;
        let h = height / 3, d = height, n = this.labels.length;
        let ave = new Array(n).fill(0);
        ctx.lineWidth = 1;
        frames.forEach((f, x) => {
            let y = 0;
            f.forEach((k, i) => {
                ave[i] += k / frames.length;
                if (!bars) return;
                let y2 = k * h * 60 / 1000;
                ctx.strokeStyle = Util.rainbow(i);
                ctx.beginPath();
                ctx.moveTo(x + .5, d - y);
                ctx.lineTo(x + .5, d - (y + y2));
                ctx.stroke();
                y += y2;
            });
        });
        let x = frames.length;
        ctx.strokeStyle = Util.rgb(100);
        ctx.beginPath();
        ctx.moveTo(0, d - h);
        ctx.lineTo(x, d - h);
        ctx.moveTo(x, d);
        ctx.lineTo(x, d - h);
        ctx.stroke();
        ctx.lineWidth = 5;
        ctx.fillStyle = Util.rgb(200);
        ctx.textAlign = "left";
        for (let i = 0; i < n; ++i) {
            let y = d - i * 17 - 12;
            ctx.strokeStyle = Util.rainbow(i);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + 5, y);
            ctx.stroke();
            ctx.fillText(`${this.labels[i]} ${Util.toStr(ave[i])} ms`, x + 10, y + 5);
        }
        ctx.lineWidth = 1;
    }
}
