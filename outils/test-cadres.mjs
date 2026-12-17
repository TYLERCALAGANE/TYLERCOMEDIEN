import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Small DOM fixture for loading races and navigation, without a browser dependency.
class Element {
  constructor() {
    this.events = {};
    this.children = [];
    this.properties = {};
    this.style = { setProperty: (key, value) => { this.properties[key] = value; } };
    const classes = new Set();
    this.classList = {
      add: value => classes.add(value), remove: value => classes.delete(value),
      contains: value => classes.has(value),
    };
  }
  addEventListener(name, callback) { this.events[name] = callback; }
  fire(name, event = {}) { this.events[name]?.(event); }
  append(...children) { this.children.push(...children); }
  before(element) { this.frame = element; }
  setAttribute(name, value) { this[name] = value; }
  removeAttribute(name) { delete this[name]; }
  focus() { document.activeElement = this; }
}
const parts = Object.fromEntries([
  "slideshow-image-current", "slideshow-image-next", "slideshow-caption", "slideshow-count",
  "slideshow-close", "slideshow-frame", "slideshow-previous", "slideshow-following",
].map(name => [name, new Element()]));
const dialog = new Element();
dialog.hidden = true;
dialog.querySelector = selector => parts[selector.slice(1)];
dialog.querySelectorAll = () => [parts["slideshow-close"], parts["slideshow-previous"], parts["slideshow-following"]];
const photos = ["portrait", "landscape", "square"].map(src => {
  const photo = new Element();
  Object.assign(photo, { src, alt: src, naturalWidth: 600, naturalHeight: 900 });
  photo.closest = () => ({ querySelector: () => ({ textContent: src }) });
  return photo;
});
const video = new Element();
Object.assign(video, { src: "movie.mp4", poster: "poster", videoWidth: 0, videoHeight: 0 });
const autreVideo = new Element();
Object.assign(autreVideo, { src: "performance.mp4", videoWidth: 0, videoHeight: 0 });
for (const lecteur of [video, autreVideo]) {
  lecteur.paused = true;
  lecteur.currentTime = 12;
  lecteur.pause = () => { lecteur.paused = true; lecteur.fire("pause"); };
  lecteur.play = () => {
    lecteur.paused = false;
    lecteur.fire("play");
    lecteur.fire("playing");
  };
}
const start = new Element();
const section = { querySelector: () => start, querySelectorAll: () => photos.filter(p => !p.hidden) };
const document = new Element();
document.body = new Element();
document.hidden = false;
document.createElement = () => new Element();
document.querySelector = selector => ({ ".slideshow": dialog, "#book-photo": section })[selector];
document.querySelectorAll = selector => selector.includes("video") ? [video, autreVideo] : photos;
const pending = new Map();
class Image {
  set src(value) {
    this.source = value;
    if (!pending.has(value)) pending.set(value, []);
    pending.get(value).push(this);
  }
}
function complete(src, width, height) {
  for (const image of pending.get(src) || []) {
    Object.assign(image, { naturalWidth: width, naturalHeight: height });
    image.onload();
  }
  pending.delete(src);
}
const timers = new Map();
let timerID = 0;
const context = vm.createContext({
  document, Image, window: {}, matchMedia: () => ({ matches: false }),
  setTimeout: (callback, delay) => { timers.set(++timerID, { callback, delay }); return timerID; },
  clearTimeout: id => timers.delete(id),
});
for (const name of ["cadres", "diaporama"]) {
  vm.runInContext(readFileSync(new URL(`../site/assets/${name}.js`, import.meta.url), "utf8"), context);
}
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
const ratio = () => parts["slideshow-frame"].properties["--media-ratio"];
const count = () => parts["slideshow-count"].textContent;

assert.equal(photos[0].frame.properties["--media-ratio"], 2 / 3);
assert.equal(photos[0].frame.children.length, 9); // Photo and eight pieces from the original frame.
complete("poster", 900, 1600);
assert.equal(video.frame.properties["--media-ratio"], 900 / 1600);
Object.assign(video, { videoWidth: 1920, videoHeight: 1080 });
video.fire("loadedmetadata");
assert.equal(video.frame.properties["--media-ratio"], 16 / 9);
assert.equal(video.src, "movie.mp4");
assert.equal(video.preload, "metadata");

assert.equal(video.frame.classList.contains("is-playing"), false);
video.fire("playing");
assert.equal(video.frame.classList.contains("is-playing"), true);
video.fire("waiting"); // Buffering keeps the bar open until playback is paused.
assert.equal(video.frame.classList.contains("is-playing"), true);
for (const event of ["pause", "ended", "emptied", "error"]) {
  video.fire(event);
  assert.equal(video.frame.classList.contains("is-playing"), false, event);
  video.fire("playing");
  assert.equal(video.frame.classList.contains("is-playing"), true, "Reprise après " + event);
}
video.fire("pause");

video.play();
assert.equal(video.paused, false);
autreVideo.play();
assert.equal(video.paused, true, "Le second lecteur met le premier en pause");
assert.equal(video.currentTime, 12, "La pause conserve la position de lecture");
assert.equal(video.frame.classList.contains("is-playing"), false, "Le clap du premier lecteur se ferme");
assert.equal(autreVideo.paused, false);
assert.equal(autreVideo.frame.classList.contains("is-playing"), true);
video.play();
assert.equal(autreVideo.paused, true, "Reprendre le premier met le second en pause");
assert.equal(autreVideo.frame.classList.contains("is-playing"), false);
autreVideo.fire("play"); // Ignore a queued play event from a reader already paused.
assert.equal(video.paused, false);
video.pause();

start.fire("click");
complete("portrait", 600, 900);
await flush();
assert.equal(ratio(), 2 / 3);
assert.equal(count(), "1 / 3");
assert.equal(parts["slideshow-image-current"].src, "portrait");
assert.equal([...timers.values()].filter(t => t.delay === 5000).length, 1);

// A slow landscape download must never replace a more recently requested photo.
parts["slideshow-following"].fire("click");
parts["slideshow-following"].fire("click");
complete("square", 800, 800);
await flush();
assert.equal(ratio(), 1);
assert.equal(count(), "3 / 3");
complete("landscape", 1600, 900);
await flush();
assert.equal(ratio(), 1);
assert.equal(count(), "3 / 3");

// Manual navigation interrupts a crossfade safely; autoplay still uses five seconds.
parts["slideshow-previous"].fire("click");
await flush();
assert.equal(ratio(), 16 / 9);
assert.equal(count(), "2 / 3");
assert.equal(parts["slideshow-image-current"].src, "square");
const autoplay = [...timers.values()].find(t => t.delay === 5000);
autoplay.callback();
await flush();
assert.equal(count(), "3 / 3");
parts["slideshow-close"].fire("click");
assert.equal(dialog.hidden, true);
assert.equal(timers.size, 0);
assert.equal(document.activeElement, start);

// The slideshow excludes photos hidden by the Performeur category filter.
photos[1].hidden = true;
start.fire("click");
await flush();
assert.equal(count(), "1 / 2");
parts["slideshow-close"].fire("click");

// A late load cannot reopen or update a closed slideshow.
photos[0].src = "late";
start.fire("click");
const beforeClose = ratio();
parts["slideshow-close"].fire("click");
complete("late", 2000, 400);
await flush();
assert.equal(dialog.hidden, true);
assert.equal(ratio(), beforeClose);
assert.equal(timers.size, 0);
console.log("Cadres : proportions photo/vidéo, chargements concurrents, filtres, fondu et défilement validés.");
