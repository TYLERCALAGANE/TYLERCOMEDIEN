(() => {
  const app = document.querySelector(".portfolio-app");
  const trigger = app?.querySelector(".brand-mark");
  const scene = app?.querySelector(".monogram-scene");
  const decor = app?.querySelector(".decor");
  const word = decor?.querySelector(".hero-lettering");
  const wordControl = app?.querySelector(".hero-lettering-control");
  const flight = scene?.querySelector(".monogram-flight");
  const card = scene?.querySelector(".monogram-card");
  const logo = scene?.querySelector(".monogram-front");
  const canvas = scene?.querySelector(".monogram-particles");
  const erosion = scene?.querySelector(".monogram-erosion");
  const dismiss = scene?.querySelector(".monogram-dismiss");
  const mobileArt = scene?.querySelector(".monogram-mobile-art");
  const mobileInk = mobileArt?.getContext("2d");
  const ink = canvas?.getContext("2d");
  const metalInk = erosion?.getContext("2d");
  if (!trigger || !scene || !decor || !word || !flight || !card || !logo || !canvas || !erosion || !dismiss) return;

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 48rem)");
  const smartphone = matchMedia("(max-width: 40rem)");
  const motionControl = app.querySelector(".hero-motion");
  const duration = 1800;
  const silver = ["#f0f7ff", "#cbd2dc", "#98a5b7", "#adbecd"];
  const gold = ["#fff0c8", "#dfb970", "#c39959"];
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const mix = (start, end, amount) => start + (end - start) * amount;
  const smooth = value => value * value * (3 - 2 * value);

  // Keep the moving highlight on the metal, away from the dark photograph.
  function prepareMetalMask() {
    if (!logo.naturalWidth) return;
    const mask = document.createElement("canvas");
    mask.width = 465;
    mask.height = 450;
    const ctx = mask.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(logo, 0, 0, mask.width, mask.height);
    const pixels = ctx.getImageData(0, 0, mask.width, mask.height);
    for (let index = 0; index < pixels.data.length; index += 4) {
      const luminance = .21 * pixels.data[index] + .72 * pixels.data[index + 1] + .07 * pixels.data[index + 2];
      pixels.data[index + 3] = Math.round(255 * clamp((luminance - 75) / 85, 0, 1));
    }
    ctx.putImageData(pixels, 0, 0);
    card.style.setProperty("--metal-mask", `url("${mask.toDataURL("image/png")}")`);
    card.classList.add("has-metal-mask");
  }

  let frame = 0;
  let waitingForHome = false;
  let layout;
  let mobileSource;
  let mobileGeometry;
  const chairMask = new Image();
  chairMask.src = new URL("chaise-premier-plan.svg", document.currentScript.src).href;

  // On phones, draw the same artwork once on a flat transparent surface.
  // Cut the chair out of the logo instead of painting a second copy of the
  // background over the lit chair (which created mismatched shadows).
  function prepareMobileSource() {
    if (!logo.naturalWidth || !mobileInk || mobileSource) return;
    try {
      const source = document.createElement("canvas");
      source.width = 465;
      source.height = 450;
      const ctx = source.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(logo, 0, 0, source.width, source.height);
      const pixels = ctx.getImageData(0, 0, source.width, source.height);
      for (let y = 0; y < source.height; y++) {
        for (let x = 0; x < source.width; x++) {
          const i = (y * source.width + x) * 4;
          const peak = Math.max(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]);
          const fade = Math.min(1, x / (source.width * .07), (source.width - 1 - x) / (source.width * .07),
            y / (source.height * .04), (source.height - 1 - y) / (source.height * .02));
          // Approximate the original screen blend with a premultiplied-like
          // transparent image, removing the dark rectangle from the JPEG.
          const opacity = clamp((peak - 18) / 237, 0, 1);
          if (peak) for (let channel = 0; channel < 3; channel++) {
            pixels.data[i + channel] = Math.round(pixels.data[i + channel] * 255 / peak);
          }
          pixels.data[i + 3] = Math.round(255 * opacity * fade);
        }
      }
      ctx.putImageData(pixels, 0, 0);
      mobileSource = source;
    } catch (error) {
      // A regular image remains visible even if reading canvas pixels fails.
      mobileSource = null;
    }
  }

  function paintMobileLogo() {
    if (!smartphone.matches || !mobileGeometry || !mobileInk || !chairMask.complete || !chairMask.naturalWidth) return;
    prepareMobileSource();
    if (!mobileSource) return;
    const { width, height, x, y, size } = mobileGeometry;
    const aspect = 900 / 930;
    const scale = mobileArt.width / size;
    const cover = Math.max(width / 1536, height / 1024);
    const style = getComputedStyle(decor);
    const left = (width - 1536 * cover) * Number(style.getPropertyValue("--studio-x"));
    const top = (height - 1024 * cover) * Number(style.getPropertyValue("--studio-y"));
    mobileInk.clearRect(0, 0, mobileArt.width, mobileArt.height);
    mobileInk.drawImage(mobileSource, 0, 0, mobileArt.width, mobileArt.height);
    mobileInk.globalCompositeOperation = "destination-out";
    mobileInk.drawImage(chairMask, (left - x + size / 2) * scale,
      (top - y + size * aspect / 2) * scale, 1536 * cover * scale, 1024 * cover * scale);
    mobileInk.globalCompositeOperation = "source-over";
    scene.classList.add("mobile-art-ready");
  }

  function positionMobile() {
    const { width, height } = decor.getBoundingClientRect();
    if (!width || !height) return;
    const headerBottom = app.querySelector(".header").getBoundingClientRect().bottom;
    const floorTop = app.querySelector(".footer").getBoundingClientRect().top;
    const top = Math.min(headerBottom + 8, height * .63);
    const bottom = Math.max(top + 50, Math.min(height - 8, floorTop - 8));
    const size = Math.min(width * .72, (bottom - top) / (900 / 930), 420);
    const y = top + (bottom - top) * .46;
    const safeY = clamp(y, top + size * (900 / 930) / 2, bottom - size * (900 / 930) / 2);
    mobileGeometry = { width, height, x: width / 2, y: safeY, size };
    app.style.setProperty("--mobile-logo-y", `${safeY}px`);
    app.style.setProperty("--mobile-logo-size", `${size}px`);
    app.style.setProperty("--mobile-letter-center", String(safeY / height));
    paintMobileLogo();
  }
  chairMask.addEventListener("load", paintMobileLogo);
  logo.addEventListener("load", paintMobileLogo);
  mobileArt?.addEventListener("contextlost", () => scene.classList.remove("mobile-art-ready"));
  mobileArt?.addEventListener("contextrestored", paintMobileLogo);


  function setState(state) {
    if (state) app.dataset.monogramme = state;
    else delete app.dataset.monogramme;
    trigger.setAttribute("aria-pressed", String(Boolean(state)));
    trigger.setAttribute("aria-label", state ? "Afficher le lettrage TYLER" : "Présenter le monogramme TC");
    dismiss.hidden = state !== "open";
    if (wordControl) wordControl.hidden = Boolean(state);
    document.dispatchEvent(new Event("monogramme:change"));
  }

  function measure() {
    const { width, height } = decor.getBoundingClientRect();
    const icon = trigger.getBoundingClientRect();
    const baseWidth = flight.offsetWidth;
    const baseHeight = flight.offsetHeight;

    // Project the chair coordinates from the reference photo using its cover crop.
    const pictureScale = Math.max(width / 1536, height / 1024);
    const style = getComputedStyle(decor);
    const pictureLeft = (width - 1536 * pictureScale) * Number(style.getPropertyValue("--studio-x"));
    const pictureTop = (height - 1024 * pictureScale) * Number(style.getPropertyValue("--studio-y"));
    const chairLeft = pictureLeft + 1193 * pictureScale;
    const chairTop = pictureTop + 558 * pictureScale;

    let destination;
    if (narrow.matches) {
      const headerBottom = app.querySelector(".header").getBoundingClientRect().bottom;
      const landingTop = headerBottom + 12;
      const landingBottom = Math.min(chairTop - 8, height - 46);
      const aboveChair = landingBottom - landingTop;
      if (aboveChair >= width * .39) {
        const size = Math.min(width * .60, aboveChair);
        destination = { x: width * .48, y: (landingTop + landingBottom) / 2, size };
      } else {
        const leftSpace = chairLeft - 20;
        const size = Math.min(width * .49, Math.max(50, leftSpace), Math.max(50, height - landingTop - 48));
        destination = { x: size / 2 + 9, y: Math.min(height - 43 - size / 2, landingTop + size * .60), size };
      }
    } else {
      const railRight = app.querySelector(".header").getBoundingClientRect().right;
      const size = Math.min(width * .30, height * .48, Math.max(88, chairLeft - railRight - 36));
      const x = clamp(width * .625, railRight + size / 2 + 16, chairLeft - size / 2 - 16);
      destination = { x, y: height * .42, size };
    }

    // The visible strokes sit inside the photo, with a small perspective zoom.
    // Keep the actual top of the T fixed while the bottom moves down.
    const zoom = 700 / (700 - 8);
    const aspect = 900 / 930;
    const top = (.041 - .5) * aspect * zoom;
    const bottom = (.99 - .5) * aspect * zoom;
    const right = (.915 - .5) * zoom;
    const left = (.5 - .073) * zoom;
    const topEdge = destination.y + top * destination.size;
    const margin = narrow.matches ? 10 : 18;
    const chair = [
      { left: pictureLeft + 1254 * pictureScale, top: chairTop },
      { left: chairLeft, top: pictureTop + 628 * pictureScale },
    ];
    const rail = narrow.matches ? 0 : app.querySelector(".header").getBoundingClientRect().right;
    const availableSize = x => Math.min(
      (x - rail - margin) / left,
      (width - x - margin) / right,
      (height - 44 - topEdge) / (bottom - top),
      ...chair.map(obstacle => Math.max(
        (obstacle.left - margin - x) / right,
        (obstacle.top - margin - topEdge) / (bottom - top),
      )),
    );
    // Center the home logo on phones, retaining the tablet and desktop composition.
    let landingX = smartphone.matches ? width / 2 : destination.x;
    let largerSize = availableSize(landingX);
    if (narrow.matches && !smartphone.matches) {
      const shiftedX = landingX - width * .11;
      const shiftedSize = availableSize(shiftedX);
      if (shiftedSize > Math.max(largerSize, destination.size) + width * .035) {
        landingX = shiftedX;
        largerSize = shiftedSize;
      }
    }
    const size = Math.max(destination.size, Math.min(destination.size * 1.53, largerSize));
    destination = { x: landingX, y: topEdge - top * size, size };

    return {
      width, height, baseWidth, baseHeight, destination,
      origin: { x: icon.left + icon.width / 2, y: icon.top + icon.height / 2, size: icon.width },
    };
  }

  function flightAt(progress) {
    const { width, height, origin, destination } = layout;
    const t = smooth(clamp(progress, 0, 1));
    const u = 1 - t;
    const dx = destination.x - origin.x;
    const x = u ** 3 * origin.x + 3 * u ** 2 * t * (origin.x + dx * .37) +
      3 * u * t ** 2 * (destination.x - dx * .12) + t ** 3 * destination.x;
    const arc = Math.min(height * .17, width * .19);
    const firstY = mix(origin.y, destination.y, .08) - arc * .35;
    const secondY = destination.y - arc;
    const y = u ** 3 * origin.y + 3 * u ** 2 * t * firstY +
      3 * u * t ** 2 * secondY + t ** 3 * destination.y;
    return { x, y, size: mix(origin.size, destination.size, t) };
  }

  function placeLogo({ x, y, size }, progress) {
    const { baseWidth, baseHeight } = layout;
    const t = smooth(progress);
    const roll = 360 * t;
    const yaw = 360 * smooth(Math.min(1, progress * 1.16));
    const pitch = 23 * Math.sin(progress * Math.PI) - 13 * Math.sin(progress * Math.PI * 2);
    scene.style.setProperty("--monogram-position",
      `translate3d(${x - baseWidth / 2}px, ${y - baseHeight / 2}px, 0) scale(${size / baseWidth})`);
    card.style.transform = `rotateZ(${roll}deg) rotateY(${yaw}deg) rotateX(${pitch}deg)`;
  }

  function resizeParticles(surface, target) {
    const density = Math.min(devicePixelRatio || 1, 2);
    surface.width = Math.round(layout.width * density);
    surface.height = Math.round(layout.height * density);
    target.setTransform(density, 0, 0, density, 0, 0);
  }

  function grainColor() {
    const palette = Math.random() < .39 ? gold : silver;
    return palette[Math.floor(Math.random() * palette.length)];
  }

  function snapshotWord() {
    const center = parseFloat(getComputedStyle(word.parentElement).getPropertyValue("--lettering-center")) || .32;
    return snapshotArtwork(word, center + .23);
  }

  function snapshotArtwork(source, portion = 1) {
    const fromLogo = source === logo;
    const rect = source.getBoundingClientRect();
    if (!rect.width || !rect.height || (fromLogo && !logo.naturalWidth)) return null;
    const pixels = document.createElement("canvas");
    pixels.width = Math.ceil(rect.width);
    pixels.height = Math.ceil(rect.height);
    const sample = pixels.getContext("2d", { willReadFrequently: true });
    if (!sample) return null;
    sample.drawImage(source, 0, 0, pixels.width, pixels.height);
    const limit = Math.min(pixels.height, Math.ceil(pixels.height * portion));
    const block = Math.max(3, Math.round(pixels.width / 285));
    const data = sample.getImageData(0, 0, pixels.width, limit).data;
    const cells = [];
    const grains = [];

    for (let y = 0; y + block <= limit; y += block) {
      for (let x = 0; x + block <= pixels.width; x += block) {
        const middle = Math.floor(block / 2);
        const pixel = 4 * ((y + middle) * pixels.width + x + middle);
        const signal = fromLogo ? Math.max(data[pixel], data[pixel + 1], data[pixel + 2]) : data[pixel + 3];
        if (signal < (fromLogo ? 45 : 22)) continue;
        const delay = 95 + (x / pixels.width) * 465 + Math.random() * 315;
        cells.push({ x, y, delay });
        if (signal > (fromLogo ? 80 : 110) && Math.random() < .69) {
          grains.push({
            x: rect.left + x + middle, y: rect.top + y + middle, delay,
            vx: 24 + Math.random() * 148, vy: -74 + Math.random() * 134,
            size: .7 + Math.random() * 2.45, lifetime: 280 + Math.random() * 630,
            color: grainColor(), bright: Math.random() < .08,
          });
        }
      }
    }
    return { rect, pixels, cells, grains, block, limit };
  }

  function createTrail() {
    const trail = [];
    const count = layout.width < 600 ? 180 : 300;
    for (let index = 0; index < count; index++) {
      const progress = .03 + index / count * .86;
      const point = flightAt(progress);
      const angle = Math.random() * 2 * Math.PI;
      const spread = Math.random() * point.size * .26;
      trail.push({
        x: point.x + Math.cos(angle) * spread, y: point.y + Math.sin(angle) * spread,
        delay: duration * progress, lifetime: 260 + Math.random() * 540,
        vx: -18 + Math.cos(angle) * 75, vy: Math.sin(angle) * 58,
        size: .7 + Math.random() * 3, bright: Math.random() < .17, color: grainColor(),
      });
    }
    return trail;
  }

  function drawDissolve(target, snapshot, time) {
    if (!snapshot) return;
    const { rect, pixels, cells, block, limit } = snapshot;
    const atmosphere = 1 - clamp(time / 650, 0, 1);
    if (atmosphere > 0 && limit < pixels.height) {
      target.globalAlpha = atmosphere;
      target.drawImage(pixels, 0, limit, pixels.width, pixels.height - limit,
        rect.left, rect.top + limit, pixels.width, pixels.height - limit);
      target.globalAlpha = 1;
    }
    if (time >= 920) return;
    target.globalAlpha = 1 - smooth(clamp((time - 490) / 430, 0, 1));
    target.drawImage(pixels, 0, 0, pixels.width, limit, rect.left, rect.top, pixels.width, limit);
    target.globalAlpha = 1;
    for (const { x, y, delay } of cells) {
      if (time >= delay) target.clearRect(rect.left + x, rect.top + y, block, block);
    }
  }

  function drawGrains(grains, time) {
    for (const { x, y, vx, vy, delay, size, lifetime, color, bright } of grains) {
      const age = time - delay;
      if (age < 0 || age >= lifetime) continue;
      const life = age / lifetime;
      const seconds = age / 1000;
      const px = x + vx * seconds;
      const py = y + vy * seconds + 64 * seconds ** 2;
      const flicker = .68 + .32 * Math.sin(age * .055 + size * 8);
      ink.globalAlpha = (1 - life) * flicker;
      ink.fillStyle = color;
      if (bright && size > 1.6) {
        const span = size * (1.3 + flicker);
        ink.fillRect(px - span, py - .35, span * 2, .7);
        ink.fillRect(px - .35, py - span, .7, span * 2);
      }
      ink.fillRect(px - size / 2, py - size / 2, size, size);
    }
    ink.globalAlpha = 1;
  }

  function settle() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (smartphone.matches) {
      positionMobile();
      canvas.hidden = erosion.hidden = true;
      flight.hidden = false;
      card.style.transform = "none";
      setState("open");
      return;
    }
    layout = measure();
    ink?.clearRect(0, 0, layout.width, layout.height);
    canvas.hidden = true;
    erosion.hidden = true;
    flight.hidden = false;
    placeLogo(layout.destination, 1);
    setState("open");
  }

  function close() {
    cancelAnimationFrame(frame);
    frame = 0;
    scene.hidden = true;
    canvas.hidden = true;
    erosion.hidden = true;
    flight.hidden = false;
    waitingForHome = false;
    setState("");
  }

  function animationEnabled() {
    return !smartphone.matches && Boolean(ink) && !reducedMotion.matches && motionControl?.getAttribute("aria-pressed") !== "false";
  }

  function restoreWord() {
    if (app.dataset.monogramme === "restore") return;
    if (document.activeElement === dismiss) trigger.focus({ preventScroll: true });
    if (app.dataset.monogramme !== "open" || !animationEnabled() || !metalInk) {
      close();
      return;
    }

    const lettering = snapshotWord();
    const silhouette = snapshotArtwork(logo);
    setState("restore");
    canvas.hidden = false;
    erosion.hidden = false;
    resizeParticles(canvas, ink);
    resizeParticles(erosion, metalInk);
    flight.hidden = true;
    const start = performance.now();

    function animate(now) {
      const time = now - start;
      const reassembly = clamp((time - 430) / 1350, 0, 1);
      const reverseTime = 1360 * (1 - reassembly);
      ink.clearRect(0, 0, layout.width, layout.height);
      metalInk.clearRect(0, 0, layout.width, layout.height);
      drawDissolve(metalInk, silhouette, time);
      if (silhouette) drawGrains(silhouette.grains, time);
      drawDissolve(ink, lettering, reverseTime);
      if (lettering) drawGrains(lettering.grains, reverseTime);
      if (reassembly === 1) close();
      else frame = requestAnimationFrame(animate);
    }

    frame = requestAnimationFrame(animate);
  }

  function reveal() {
    scene.hidden = false;
    if (!animationEnabled()) {
      settle();
      return;
    }
    layout = measure();

    const snapshot = snapshotWord();
    const trail = createTrail();
    canvas.hidden = false;
    resizeParticles(canvas, ink);
    placeLogo(layout.origin, 0);
    setState("flight");
    const start = performance.now();

    function animate(now) {
      const time = now - start;
      if (time >= duration + 530) {
        settle();
        return;
      }
      const progress = Math.min(1, time / duration);
      placeLogo(flightAt(progress), progress);
      ink.clearRect(0, 0, layout.width, layout.height);
      drawDissolve(ink, snapshot, time);
      if (snapshot) drawGrains(snapshot.grains, time);
      drawGrains(trail, time);
      frame = requestAnimationFrame(animate);
    }

    frame = requestAnimationFrame(animate);
  }

  trigger.setAttribute("role", "button");
  trigger.setAttribute("aria-label", "Présenter le monogramme TC");
  trigger.setAttribute("aria-pressed", "false");
  trigger.title = "Basculer entre le monogramme TC et le lettrage TYLER";
  trigger.addEventListener("click", event => {
    event.preventDefault();
    if (app.dataset.monogramme) {
      restoreWord();
    } else if (waitingForHome) {
      close();
    } else if (app.dataset.rubrique !== "accueil") {
      waitingForHome = true;
      location.hash = "accueil";
    } else {
      reveal();
    }
  });
  wordControl?.addEventListener("click", () => {
    if (app.dataset.rubrique !== "accueil" || app.dataset.monogramme) return;
    if (document.activeElement === wordControl) trigger.focus({ preventScroll: true });
    reveal();
  });
  dismiss.addEventListener("click", restoreWord);
  trigger.addEventListener("keydown", event => {
    if (event.key === " ") {
      event.preventDefault();
      if (!event.repeat) trigger.click();
    }
  });
  window.addEventListener("hashchange", () => {
    if (waitingForHome && app.dataset.rubrique === "accueil") {
      waitingForHome = false;
      trigger.focus({ preventScroll: true });
      // Let the home composition replace the dimmed view behind the previous section.
      requestAnimationFrame(() => {
        if (app.dataset.rubrique === "accueil" && !app.dataset.monogramme) reveal();
      });
    } else if (app.dataset.rubrique !== "accueil" && app.dataset.monogramme) {
      close();
    } else if (app.dataset.rubrique === "accueil" && !app.dataset.monogramme) {
      // The landing composition always starts with the large monogram.
      scene.hidden = false;
      settle();
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && app.dataset.monogramme) restoreWord();
  });
  window.addEventListener("resize", () => {
    if (app.dataset.monogramme === "restore") close();
    else if (app.dataset.monogramme) settle();
    else if (smartphone.matches && app.dataset.rubrique === "accueil") {
      positionMobile();
      document.dispatchEvent(new Event("monogramme:change"));
    }
  });
  // Viewport changes when the phone browser expands/collapses its address bar,
  // and a return from the back-forward cache must not leave the first layout stale.
  let mobileResize = 0;
  function scheduleMobileLayout() {
    if (!smartphone.matches || app.dataset.rubrique !== "accueil" || mobileResize) return;
    mobileResize = requestAnimationFrame(() => {
      mobileResize = 0;
      if (!smartphone.matches || app.dataset.rubrique !== "accueil") return;
      positionMobile();
      document.dispatchEvent(new Event("monogramme:change"));
    });
  }
  window.visualViewport?.addEventListener("resize", scheduleMobileLayout);
  window.addEventListener("pageshow", scheduleMobileLayout);
  window.addEventListener("load", scheduleMobileLayout);
  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(scheduleMobileLayout);
    observer.observe(decor);
    observer.observe(app.querySelector(".header"));
  }
  reducedMotion.addEventListener("change", () => {
    if (!reducedMotion.matches) return;
    if (app.dataset.monogramme === "flight") settle();
    else if (app.dataset.monogramme === "restore") close();
  });
  motionControl?.addEventListener("click", () => {
    if (motionControl.getAttribute("aria-pressed") !== "false") return;
    if (app.dataset.monogramme === "flight") settle();
    else if (app.dataset.monogramme === "restore") close();
  });

  if (app.dataset.rubrique === "accueil") {
    scene.hidden = false;
    settle();
  }
  function prepareArtwork() {
    if (smartphone.matches) paintMobileLogo();
    else prepareMetalMask();
  }
  if (logo.complete) prepareArtwork();
  else logo.addEventListener("load", prepareArtwork, { once: true });
  smartphone.addEventListener("change", () => {
    if (app.dataset.monogramme) settle();
    prepareArtwork();
  });
})();
