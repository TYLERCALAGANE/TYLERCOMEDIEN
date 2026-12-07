(() => {
  const stage = document.querySelector(".hero-stage");
  const scene = stage?.closest(".hero-visual");
  const canvas = stage?.querySelector("canvas");
  const control = document.querySelector(".hero-motion");
  const context = canvas?.getContext("2d");
  if (!context || !control) return;

  // The approved artwork is a raster image, so its original typeface is unknown.
  // Use restrained Roman capitals and the same brushed steel lighting.
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const letters = "TYLER";
  const fontFamily = 'Baskerville, "Times New Roman", Georgia, serif';
  let width = 0;
  let height = 0;
  let seen = false;
  let paused = false;
  let animation = 0;
  let elapsed = 0;
  let previous = 0;

  function drawWord(yaw, reflected = false) {
    const fontSize = 100;
    const tracking = 6;
    context.font = `600 ${fontSize}px ${fontFamily}`;
    const widths = [...letters].map(letter => context.measureText(letter).width);
    const wordWidth = widths.reduce((sum, value) => sum + value, tracking * (letters.length - 1));
    const scale = Math.min(width * .86 / wordWidth, height * .38 / fontSize);
    const turn = Math.cos(yaw);
    const centerX = width * .51;
    const centerY = height * .48;
    const depth = 11 * scale;
    const front = turn >= 0;
    const stroke = (offsetX = 0, offsetY = 0, fill = true) => {
      let x = -wordWidth / 2;
      for (let i = 0; i < letters.length; i++) {
        if (fill) context.fillText(letters[i], x + offsetX, offsetY);
        else context.strokeText(letters[i], x + offsetX, offsetY);
        x += widths[i] + tracking;
      }
    };
    context.save();
    context.translate(centerX, centerY + (reflected ? height * .245 : 0));
    context.scale(scale * turn, reflected ? -scale * .26 : scale);
    context.transform(1, -.055, .025 * Math.sin(yaw), 1, 0, 0);
    context.textBaseline = "middle";
    context.shadowBlur = reflected ? 0 : 17 / scale;
    context.shadowColor = "#02060dcc";
    if (!reflected) {
      // Offset copies suggest the thickness of polished metal while it turns.
      for (let layer = 9; layer >= 1; layer--) {
        context.fillStyle = layer % 3 === 0 ? "#263b4d" : "#60798b";
        stroke((front ? 1 : -1) * layer * depth / 10 / scale, layer * depth / 14 / scale);
      }
    }
    const metal = context.createLinearGradient(0, -55, 0, 55);
    metal.addColorStop(0, "#faf9f4");
    metal.addColorStop(.17, "#d5d9dc");
    metal.addColorStop(.39, "#7d929f");
    metal.addColorStop(.54, "#e4e6e5");
    metal.addColorStop(.69, "#a4b7c3");
    metal.addColorStop(1, "#5c7285");
    context.fillStyle = metal;
    context.globalAlpha = reflected ? .18 : 1;
    stroke();
    if (!reflected) {
      context.lineWidth = .55;
      context.strokeStyle = "#f5f9fa8c";
      stroke(0, 0, false);
    }
    context.restore();
  }

  function draw(time) {
    if (!width || !height) return;
    const phase = time % 18000;
    const progress = Math.max(0, Math.min(1, (phase - 6200) / 4400));
    const ease = progress * progress * (3 - 2 * progress);
    const yaw = -.19 + .08 * Math.sin(time / 1550) + Math.PI * 2 * ease;
    context.clearRect(0, 0, width, height);
    const shadow = context.createRadialGradient(width * .51, height * .76, 0, width * .51, height * .76, width * .34);
    shadow.addColorStop(0, "#02060ec9");
    shadow.addColorStop(1, "#02060e00");
    context.fillStyle = shadow;
    context.fillRect(0, height * .63, width, height * .34);
    drawWord(yaw, true);
    drawWord(yaw);
  }

  function resize() {
    ({ width, height } = canvas.getBoundingClientRect());
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    draw(reducedMotion.matches ? 0 : elapsed);
    if (width && height) stage.classList.add("is-rendered");
  }

  function tick(now) {
    elapsed += previous ? Math.min(now - previous, 100) : 0;
    previous = now;
    draw(elapsed);
    animation = window.requestAnimationFrame(tick);
  }

  function syncMotion() {
    const enabled = !reducedMotion.matches && !paused;
    const moving = enabled && seen && !document.hidden;
    scene?.classList.toggle("is-moving", moving);
    control.hidden = reducedMotion.matches;
    control.setAttribute("aria-pressed", String(enabled));

    if (moving) {
      if (!animation) animation = window.requestAnimationFrame(tick);
    } else {
      window.cancelAnimationFrame(animation);
      animation = 0;
      previous = 0;
      if (reducedMotion.matches) draw(0);
    }
  }

  control.addEventListener("click", () => {
    paused = !paused;
    syncMotion();
  });
  document.addEventListener("visibilitychange", syncMotion);
  reducedMotion.addEventListener("change", syncMotion);
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    syncMotion();
  }).observe(stage);

  resize();
  syncMotion();
})();
