(() => {
  const stage = document.querySelector(".hero-stage");
  const scene = stage?.closest(".hero-visual");
  const canvas = stage?.querySelector("canvas");
  const control = document.querySelector(".hero-motion");
  const context = canvas?.getContext("2d");
  if (!context || !control) return;

  // Outlines drawn for this wordmark, clockwise around each letter.
  const glyphs = [
    { width: 106, rings: [[[0, 0], [106, 0], [106, 15], [62, 15], [62, 100], [44, 100], [44, 15], [0, 15]]] },
    { width: 99, rings: [[[0, 0], [21, 0], [49, 45], [78, 0], [99, 0], [58, 64], [58, 100], [40, 100], [40, 64]]] },
    { width: 84, rings: [[[0, 0], [18, 0], [18, 85], [84, 85], [84, 100], [0, 100]]] },
    { width: 95, rings: [[[0, 0], [95, 0], [95, 15], [18, 15], [18, 42], [81, 42], [81, 57], [18, 57], [18, 85], [95, 85], [95, 100], [0, 100]]] },
    {
      width: 100,
      rings: [
        [[0, 0], [64, 0], [80, 4], [91, 13], [96, 27], [94, 41], [84, 53], [68, 59], [100, 100], [77, 100], [48, 62], [18, 62], [18, 100], [0, 100]],
        [[18, 15], [18, 47], [60, 47], [69, 45], [75, 39], [78, 30], [75, 22], [69, 17], [60, 15]],
      ],
    },
  ];
  const tracking = 16;
  const wordWidth = glyphs.reduce((sum, glyph) => sum + glyph.width + tracking, -tracking);
  let left = -wordWidth / 2;
  const outlines = glyphs.map(({ width, rings }) => {
    const letter = rings.map(ring => ring.map(([x, y]) => [x + left, y - 50]));
    left += width + tracking;
    return letter;
  });

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let seen = false;
  let paused = false;
  let animation = 0;
  let elapsed = 0;
  let previous = 0;

  function projectWord(yaw, pitch, scale, centerX, centerY) {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosX = Math.cos(pitch);
    const sinX = Math.sin(pitch);

    function project([x, y], z) {
      const rotatedX = x * cosY + z * sinY;
      const rotatedZ = z * cosY - x * sinY;
      const depth = y * sinX + rotatedZ * cosX;
      const zoom = 1080 / (1080 - depth) * scale;
      return {
        x: centerX + rotatedX * zoom,
        y: centerY + (y * cosX - rotatedZ * sinX) * zoom,
        depth,
      };
    }

    const faces = [];

    function addFace(rings, material, light = 0) {
      const surface = rings[0];
      const area = surface.reduce((sum, point, index) => {
        const next = surface[(index + 1) % surface.length];
        return sum + point.x * next.y - next.x * point.y;
      }, 0);
      if (area <= 0) return;

      const depth = surface.reduce((sum, point) => sum + point.depth, 0) / surface.length;
      faces.push({ rings, material, light, depth });
    }

    for (const letter of outlines) {
      const front = letter.map(ring => ring.map(point => project(point, 13)));
      const rear = letter.map(ring => ring.map(point => project(point, -13)));
      addFace(front, "face");
      addFace(rear.map(ring => [...ring].reverse()), "face");

      letter.forEach((ring, ringIndex) => {
        const face = front[ringIndex];
        const back = rear[ringIndex];
        ring.forEach(([x, y], index) => {
          const next = (index + 1) % ring.length;
          const dx = ring[next][0] - x;
          const dy = ring[next][1] - y;
          const edge = Math.hypot(dx, dy);
          const light = (dy * (cosY * 0.35 - sinY * 0.48) + dx * 0.68) / edge;
          addFace([[face[index], back[index], back[next], face[next]]], "edge", light);
        });
      });
    }
    return faces.sort((a, b) => a.depth - b.depth);
  }

  function paintFaces(faces, centerY, scale, sweep, reflected) {
    const metal = context.createLinearGradient(0, centerY - 64 * scale, 0, centerY + 69 * scale);
    metal.addColorStop(0, "#f3d9b8");
    metal.addColorStop(.31, "#a5bed4");
    metal.addColorStop(.49, "#dce8f1");
    metal.addColorStop(.52, "#6a839c");
    metal.addColorStop(.83, "#b4c6d6");
    metal.addColorStop(1, "#7d95ae");

    const sheen = context.createLinearGradient(sweep - width * .17, centerY + height * .21,
      sweep + width * .17, centerY - height * .21);
    sheen.addColorStop(0, "#ffe8c700");
    sheen.addColorStop(.39, "#ffe8c700");
    sheen.addColorStop(.52, "#ffe8c7c7");
    sheen.addColorStop(.64, "#ffe8c700");
    sheen.addColorStop(1, "#ffe8c700");

    context.lineJoin = "round";
    context.lineWidth = Math.max(.45, scale * .75);
    for (const { rings, material, light } of faces) {
      context.beginPath();
      for (const ring of rings) {
        context.moveTo(ring[0].x, ring[0].y);
        for (const point of ring.slice(1)) context.lineTo(point.x, point.y);
        context.closePath();
      }
      if (material === "edge") {
        context.fillStyle = `hsl(211, 24%, ${34 + 27 * light}%)`;
        context.fill("evenodd");
      } else {
        context.fillStyle = metal;
        context.fill("evenodd");
        if (!reflected) {
          context.fillStyle = sheen;
          context.fill("evenodd");
          context.strokeStyle = "#e7f2ff91";
          context.stroke();
        }
      }
    }
  }

  function draw(time) {
    if (!width || !height) return;
    const phase = time % 18000;
    const turn = Math.max(0, Math.min(1, (phase - 6200) / 4400));
    const yaw = -.32 + .15 * Math.sin(time / 1550) + Math.PI * 2 * turn * turn * (3 - 2 * turn);
    const pitch = -.15 + .055 * Math.sin(time / 2400);
    const scale = Math.min(width * .86 / wordWidth, height * .0049);
    const centerX = width * .51;
    const centerY = height * .49;
    const floor = centerY + scale * 70;
    const sweep = width * (-.22 + 1.44 * Math.min(1, (phase + 2100) / 5700));
    const faces = projectWord(yaw, pitch, scale, centerX, centerY);

    context.clearRect(0, 0, width, height);

    context.save();
    context.translate(centerX, floor + scale * 7);
    context.scale(1, .16);
    const shadowRadius = width * (.27 + .15 * Math.abs(Math.cos(yaw)));
    const shadow = context.createRadialGradient(0, 0, 0, 0, 0, shadowRadius);
    shadow.addColorStop(0, "#030608db");
    shadow.addColorStop(.52, "#03060868");
    shadow.addColorStop(1, "#03060800");
    context.fillStyle = shadow;
    context.fillRect(-shadowRadius, -shadowRadius, shadowRadius * 2, shadowRadius * 2);
    context.restore();

    context.save();
    context.globalAlpha = .14;
    context.translate(0, floor * 1.34);
    context.scale(1, -.34);
    paintFaces(faces, centerY, scale, sweep, true);
    context.restore();

    paintFaces(faces, centerY, scale, sweep, false);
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
