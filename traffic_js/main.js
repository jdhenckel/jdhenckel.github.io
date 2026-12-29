import { Traffic } from "./traffic.js";

// The single global instance; event handlers and drivers refer to it as "app".
window.app = new Traffic(document.querySelector("canvas"));
app.start();
