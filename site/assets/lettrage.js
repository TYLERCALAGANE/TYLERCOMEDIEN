(() => {
  const stage = document.querySelector(".hero-stage");
  const scene = stage?.closest(".hero-visual");
  const canvas = stage?.querySelector("canvas");
  const control = document.querySelector(".hero-motion");
  const context = canvas?.getContext("2d");
  if (!context || !control) return;

  // Custom capitals in a 100-unit cap height. The T follows the monogram:
  // a long curved crossbar, a slightly tapered stem and a flared foot.
  const glyphs = [
    { width: 96, rings: [[
      [0, 0], [96, 0], [94, 18], [91, 18], [87, 10, 81, 8, 71, 8],
      [58, 8], [56, 8, 55, 10, 55, 14], [54, 80],
      [54, 92, 56, 95, 67, 97], [67, 100], [29, 100], [29, 97],
      [40, 95, 42, 92, 42, 80], [41, 14], [41, 10, 40, 8, 38, 8], [25, 8],
      [15, 8, 9, 10, 5, 18], [2, 18],
    ]] },
    { width: 88, rings: [[
      [0, 0], [33, 0], [33, 3], [26, 4, 24, 6, 28, 12], [48, 47],
      [68, 13], [72, 6, 72, 4, 64, 3], [64, 0], [88, 0], [88, 3],
      [82, 4, 78, 8, 73, 16], [51, 54], [51, 81],
      [51, 92, 53, 95, 63, 97], [63, 100], [26, 100], [26, 97],
      [36, 95, 38, 92, 38, 81], [38, 56], [13, 14],
      [9, 7, 5, 4, 0, 3],
    ]] },
    { width: 72, rings: [[
      [0, 0], [38, 0], [38, 3], [28, 5, 25, 8, 25, 19], [25, 87],
      [25, 92, 27, 93, 33, 93], [49, 93], [58, 93, 64, 89, 69, 80],
      [72, 80], [68, 100], [0, 100], [0, 97],
      [10, 95, 12, 91, 12, 81], [12, 19], [12, 8, 10, 5, 0, 3],
    ]] },
    { width: 74, rings: [[
      [0, 0], [69, 0], [71, 18], [68, 18], [64, 10, 58, 7, 48, 7],
      [25, 7], [25, 44], [43, 44], [51, 44, 55, 42, 57, 34], [60, 34],
      [60, 61], [57, 61], [55, 54, 51, 51, 43, 51], [25, 51], [25, 87],
      [25, 91, 27, 93, 34, 93], [50, 93], [60, 93, 66, 89, 71, 80],
      [74, 80], [70, 100], [0, 100], [0, 97],
      [10, 95, 12, 91, 12, 81], [12, 19], [12, 8, 10, 5, 0, 3],
    ]] },
    { width: 88, rings: [[
      [0, 0], [40, 0], [63, 0, 75, 9, 75, 25], [75, 38, 67, 47, 53, 51],
      [77, 85], [81, 92, 85, 95, 88, 97], [88, 100], [66, 100],
      [64, 96, 61, 91, 57, 85], [37, 54], [25, 54], [25, 81],
      [25, 92, 27, 95, 37, 97], [37, 100], [0, 100], [0, 97],
      [10, 95, 12, 91, 12, 81], [12, 19], [12, 8, 10, 5, 0, 3],
    ], [
      [25, 7], [25, 47], [35, 47], [52, 47, 61, 40, 61, 26],
      [61, 13, 53, 7, 38, 7],
    ]] },
  ];
  const tracking = 14;
  const wordWidth = glyphs.reduce((sum, glyph) => sum + glyph.width + tracking, -tracking);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reflection = document.createElement("canvas");
  const reflectionContext = reflection.getContext("2d");
  const grain = document.createElement("canvas");
  grain.width = grain.height = 96;
  const grainContext = grain.getContext("2d");
  let seed = 41;
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  if (grainContext) {
    for (let index = 0; index < 1400; index++) {
      const x = random() * grain.width;
      const y = random() * grain.height;
      const length = 2 + random() * 12;
      grainContext.fillStyle = index % 2 ? "#ffffff13" : "#0c182319";
      grainContext.fillRect(x, y, length, .55);
      if (x + length > grain.width) grainContext.fillRect(x - grain.width, y, length, .55);
    }
  }
  const brushedMetal = grainContext && context.createPattern(grain, "repeat");
  let width = 0;
  let height = 0;
  let centerRatio = .32;
  let floorRatio = .74;
  let seen = false;
  let paused = false;
  let animation = 0;
  let elapsed = 0;
  let previous = 0;

  function flattenRing(commands, left) {
    const points = [commands[0]];
    for (const command of commands.slice(1)) {
      if (command.length === 2) {
        points.push(command);
        continue;
      }

      const [x0, y0] = points[points.length - 1];
      const [x1, y1, x2, y2, x3, y3] = command;
      const length = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
      const steps = Math.max(4, Math.ceil(length / 3));
      for (let step = 1; step <= steps; step++) {
        const t = step / steps;
        const u = 1 - t;
        points.push([
          u ** 3 * x0 + 3 * u ** 2 * t * x1 + 3 * u * t ** 2 * x2 + t ** 3 * x3,
          u ** 3 * y0 + 3 * u ** 2 * t * y1 + 3 * u * t ** 2 * y2 + t ** 3 * y3,
        ]);
      }
    }
    return points.map(([x, y]) => [x + left, y - 50]);
  }

  function inwardNormal([x1, y1], [x2, y2]) {
    const length = Math.hypot(x2 - x1, y2 - y1);
    return [(y1 - y2) / length, (x2 - x1) / length];
  }

  let left = -wordWidth / 2;
  const letters = glyphs.map(glyph => {
    const rings = glyph.rings.map(commands => {
      const wall = flattenRing(commands, left);
      const normals = wall.map((point, index) => inwardNormal(point, wall[(index + 1) % wall.length]));
      const surface = wall.map(([x, y], index) => {
        const before = normals[(index + wall.length - 1) % wall.length];
        const after = normals[index];
        const inset = 1.24 / Math.max(.54, 1 + before[0] * after[0] + before[1] * after[1]);
        return [x + (before[0] + after[0]) * inset, y + (before[1] + after[1]) * inset];
      });
      return { wall, surface, normals };
    });
    left += glyph.width + tracking;
    return rings;
  });

  function projectWord(yaw, pitch, scale, centerX, centerY) {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosX = Math.cos(pitch);
    const sinX = Math.sin(pitch);

    function project([x, y], z) {
      const rotatedX = x * cosY + z * sinY;
      const rotatedZ = z * cosY - x * sinY;
      const depth = y * sinX + rotatedZ * cosX;
      const zoom = 1020 / (1020 - depth) * scale;
      return {
        x: centerX + rotatedX * zoom,
        y: centerY + (y * cosX - rotatedZ * sinX) * zoom,
        depth,
      };
    }

    const faces = [];

    function addFace(rings, material, light = 0) {
      const outline = rings[0];
      let area = 0;
      let totalDepth = 0;
      for (let index = 0; index < outline.length; index++) {
        const point = outline[index];
        const next = outline[(index + 1) % outline.length];
        area += point.x * next.y - next.x * point.y;
        totalDepth += point.depth;
      }
      if (area > 0) faces.push({ rings, material, light, depth: totalDepth / outline.length });
    }

    for (const letter of letters) {
      const front = [];
      const rear = [];
      for (const { wall, surface, normals } of letter) {
        const face = surface.map(point => project(point, 13));
        const rim = wall.map(point => project(point, 10.5));
        const backRim = wall.map(point => project(point, -10.5));
        const back = surface.map(point => project(point, -13));
        front.push(face);
        rear.push([...back].reverse());

        for (let index = 0; index < wall.length; index++) {
          const next = (index + 1) % wall.length;
          const [nx, ny] = normals[index];
          const light = nx * (.54 * cosY - .33 * sinY) + ny * .83;
          addFace([[rim[index], backRim[index], backRim[next], rim[next]]], "wall", light);
          addFace([[face[index], rim[index], rim[next], face[next]]], "bevel", light + .25 * cosY);
          addFace([[backRim[index], back[index], back[next], backRim[next]]], "bevel", light - .25 * cosY);
        }
      }
      addFace(front, "face");
      addFace(rear, "face");
    }
    return faces.sort((a, b) => a.depth - b.depth);
  }

  function paintFaces(target, faces, centerY, scale, sweep, reflected) {
    const metal = target.createLinearGradient(width * .47, centerY - 62 * scale, width * .54, centerY + 63 * scale);
    metal.addColorStop(0, "#b3bac0");
    metal.addColorStop(.19, "#e5e8e9");
    metal.addColorStop(.40, "#adb8c0");
    metal.addColorStop(.56, "#788692");
    metal.addColorStop(.80, "#c3cdd5");
    metal.addColorStop(1, "#a1adb8");

    const sheen = target.createLinearGradient(sweep - width * .24, centerY + 53 * scale,
      sweep + width * .24, centerY - 53 * scale);
    sheen.addColorStop(0, "#faf5eb00");
    sheen.addColorStop(.32, "#faf5eb08");
    sheen.addColorStop(.49, "#faf5ebb0");
    sheen.addColorStop(.58, "#f2f4f85c");
    sheen.addColorStop(1, "#faf5eb00");

    for (const { rings, material, light } of faces) {
      target.beginPath();
      for (const ring of rings) {
        target.moveTo(ring[0].x, ring[0].y);
        for (let index = 1; index < ring.length; index++) target.lineTo(ring[index].x, ring[index].y);
        target.closePath();
      }
      if (material === "face") {
        target.fillStyle = metal;
        target.fill("evenodd");
        if (!reflected) {
          target.fillStyle = sheen;
          target.fill("evenodd");
          if (brushedMetal) {
            target.fillStyle = brushedMetal;
            target.fill("evenodd");
          }
        }
      } else {
        const brightness = material === "bevel" ? 57 + 33 * light : 36 + 28 * light;
        target.fillStyle = `hsl(211, 13%, ${Math.max(14, Math.min(93, brightness))}%)`;
        target.fill();
        target.strokeStyle = target.fillStyle;
        target.lineWidth = .4;
        target.stroke();
      }
    }
  }

  function draw(time) {
    if (!width || !height) return;
    const phase = time % 18000;
    const turn = Math.max(0, Math.min(1, (phase - 6200) / 4400));
    const yaw = -.34 + .085 * Math.sin(time / 1550) + Math.PI * 2 * turn * turn * (3 - 2 * turn);
    const pitch = -.12 + .035 * Math.sin(time / 2400);
    const scale = Math.min(width * .84 / wordWidth, height * .0035);
    const centerX = width * .51;
    const centerY = height * centerRatio;
    const floor = height * floorRatio;
    const sweep = width * (phase < 6500 ? .43 + phase / 6500 * .71 : 1.14);
    const faces = projectWord(yaw, pitch, scale, centerX, centerY);

    context.clearRect(0, 0, width, height);

    context.save();
    context.translate(centerX, floor + scale * 5);
    context.scale(1, .10);
    const shadowRadius = width * (.14 + .25 * Math.abs(Math.cos(yaw)));
    const shadow = context.createRadialGradient(0, 0, 0, 0, 0, shadowRadius);
    shadow.addColorStop(0, "#03060862");
    shadow.addColorStop(1, "#03060800");
    context.fillStyle = shadow;
    context.fillRect(-shadowRadius, -shadowRadius, shadowRadius * 2, shadowRadius * 2);
    context.restore();

    if (reflectionContext) {
      const squeeze = .24;
      const origin = floor + squeeze * (centerY + 49 * scale);
      reflectionContext.clearRect(0, 0, width, height);
      reflectionContext.save();
      reflectionContext.translate(0, origin);
      reflectionContext.scale(1, -squeeze);
      paintFaces(reflectionContext, faces, centerY, scale, sweep, true);
      reflectionContext.restore();

      const fade = reflectionContext.createLinearGradient(0, floor - 4, 0, floor + 26 * scale);
      fade.addColorStop(0, "#ffffff20");
      fade.addColorStop(1, "#ffffff00");
      reflectionContext.globalCompositeOperation = "destination-in";
      reflectionContext.fillStyle = fade;
      reflectionContext.fillRect(0, 0, width, height);
      const chair = reflectionContext.createLinearGradient(width * .43, 0, width * .74, 0);
      chair.addColorStop(0, "#fff");
      chair.addColorStop(1, "#fff0");
      reflectionContext.fillStyle = chair;
      reflectionContext.fillRect(0, 0, width, height);
      reflectionContext.globalCompositeOperation = "source-over";
      context.drawImage(reflection, 0, 0, width, height);
    }

    paintFaces(context, faces, centerY, scale, sweep, false);
  }

  function resize() {
    ({ width, height } = canvas.getBoundingClientRect());
    const layout = window.getComputedStyle(stage);
    centerRatio = Number.parseFloat(layout.getPropertyValue("--lettering-center")) || .32;
    floorRatio = Number.parseFloat(layout.getPropertyValue("--lettering-floor")) || .74;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    reflection.width = canvas.width;
    reflection.height = canvas.height;
    reflectionContext?.setTransform(density, 0, 0, density, 0, 0);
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
