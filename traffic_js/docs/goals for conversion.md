
This is a very old project that I wrote using Processing 3.
Now i'd like to convert it to plain JavaScript so that it can run in a web browser. Here are my goals for the conversion:

Read only from "traffic" folder.  Write only to "traffic_js" folder.  
The original Processing code is in the "traffic" folder, and the converted JavaScript code will be in the "traffic_js" folder.

1. **Preserve Functionality Generally**: Preserve features and behaviors of the original Processing project in the JavaScript version.

2. **Fix Bugs and Issues**: Identify and resolve any bugs or issues that may arise during the conversion process.

* Take advantage of modern web technologies and best practices
* produce index.html that has a canvas that is fills the window and resizes
* all the UI text is drawn onto the canvas, no HTML elements for UI
* use JS modules and import/export to organize all code
* instead of the convert and "Target" class: simply provide "static fromObject(data)" for each Car, Road, etc.
* instead of saving a file, provide a "download" key press that saves the current state of the simulation to a JSON file
* instead of loading a file, provide a "load" key press that allows the user to select a JSON file and upload it
* be intelligent about using js capabilities
* don't worry about cell phones.  assume desktop browser with latest Chromium, with mouse and keyboard.
* use native CSS with nesting as needed
* create class Vec2 in js, and use it instead of PVector.
* create useful methods on Vec2, such as add, sub, mult, div, len, fromAngle, etc.
* The name of the top level class is "Traffic" and the instance of it is called "app".
* Unless you have a better idea, the event handler code can assume the "app" is a global variable, and can call methods on it directly.

Style guide

* indent code with 4 spaces
* do not omit the optional semicolons at the end of lines
* use "let" always, and never "var" or "const" for variable declarations
* Use global function sparingly, create "Util" class as appropriate for utility functions
* filenames should be lowercase with underscores, for example: "my_file.js"
* classes should be named in PascalCase, for example: "MyClass"
* prefer compact code.
* use minimal comments, copy over comments from the original Processing code where appropriate.
* precede every function or method with a comment that explains why it exists, and any subtlety with how it works
* annotate private methods in comments, but not with special names # or _.

