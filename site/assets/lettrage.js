(() => {
  const stage = document.querySelector(".hero-stage");
  const wordControl = document.querySelector(".hero-lettering-control");
  const scene = stage?.closest(".hero-visual");
  const canvas = stage?.querySelector("canvas");
  const control = document.querySelector(".hero-motion");
  const context = canvas?.getContext("2d");
  if (!context || !control) return;

  // Custom capitals in a 100-unit cap height. The T follows the monogram:
  // a long curved crossbar, a slightly tapered stem and a flared foot.
  const glyphs = {
    T: { width: 96, rings: [[
      [0, 0], [96, 0], [94, 18], [91, 18], [87, 10, 81, 8, 71, 8],
      [59, 8], [57, 8, 56, 10, 56, 14], [55, 80],
      [55, 92, 57, 95, 67, 97], [67, 100], [29, 100], [29, 97],
      [39, 95, 41, 92, 41, 80], [40, 14], [40, 10, 39, 8, 37, 8], [25, 8],
      [15, 8, 9, 10, 5, 18], [2, 18],
    ]] },
    Y: { width: 88, rings: [[
      [0, 0], [33, 0], [33, 3], [26, 4, 24, 6, 28, 12], [48, 47],
      [68, 13], [72, 6, 72, 4, 64, 3], [64, 0], [88, 0], [88, 3],
      [82, 4, 78, 8, 73, 16], [52, 54], [52, 81],
      [52, 92, 54, 95, 63, 97], [63, 100], [26, 100], [26, 97],
      [35, 95, 37, 92, 37, 81], [37, 56], [13, 14],
      [9, 7, 5, 4, 0, 3],
    ]] },
    L: { width: 72, rings: [[
      [0, 0], [38, 0], [38, 3], [29, 5, 26, 8, 26, 19], [26, 87],
      [26, 92, 28, 93, 33, 93], [49, 93], [58, 93, 64, 89, 69, 80],
      [72, 80], [68, 100], [0, 100], [0, 97],
      [9, 95, 11, 91, 11, 81], [11, 19], [11, 8, 9, 5, 0, 3],
    ]] },
    E: { width: 74, rings: [[
      [0, 0], [69, 0], [71, 18], [68, 18], [64, 10, 58, 7, 48, 7],
      [26, 7], [26, 44], [43, 44], [51, 44, 55, 42, 57, 34], [60, 34],
      [60, 61], [57, 61], [55, 54, 51, 51, 43, 51], [26, 51], [26, 87],
      [26, 91, 28, 93, 34, 93], [50, 93], [60, 93, 66, 89, 71, 80],
      [74, 80], [70, 100], [0, 100], [0, 97],
      [9, 95, 11, 91, 11, 81], [11, 19], [11, 8, 9, 5, 0, 3],
    ]] },
    R: { width: 88, rings: [[
      [0, 0], [40, 0], [63, 0, 75, 9, 75, 25], [75, 38, 67, 47, 53, 51],
      [77, 85], [81, 92, 85, 95, 88, 97], [88, 100], [66, 100],
      [64, 96, 61, 91, 57, 85], [37, 54], [26, 54], [26, 81],
      [26, 92, 28, 95, 37, 97], [37, 100], [0, 100], [0, 97],
      [9, 95, 11, 91, 11, 81], [11, 19], [11, 8, 9, 5, 0, 3],
    ], [
      [26, 7], [26, 47], [35, 47], [52, 47, 61, 40, 61, 26],
      [61, 13, 53, 7, 38, 7],
    ]] },
    C: { width: 91, rings: [[
      [87, 2], [89, 26], [85, 26], [79, 12, 68, 5, 53, 5],
      [31, 5, 17, 24, 17, 50], [17, 77, 32, 95, 54, 95],
      [70, 95, 81, 88, 88, 74], [91, 75], [88, 92],
      [76, 98, 65, 101, 52, 101], [20, 101, 1, 80, 1, 51],
      [1, 21, 22, -1, 52, -1], [66, -1, 76, 3, 80, 5], [84, 5],
    ]] },
    A: { width: 95, rings: [[
      [47, 0], [55, 0], [87, 85], [90, 93, 92, 96, 95, 97], [95, 100],
      [61, 100], [61, 97], [72, 95, 74, 92, 70, 82], [63, 64],
      [29, 64], [21, 84], [18, 93, 20, 95, 30, 97], [30, 100],
      [0, 100], [0, 97], [7, 95, 11, 90, 15, 81],
    ], [[46, 19], [32, 57], [60, 57]]] },
    G: { width: 101, rings: [[
      [87, 2], [89, 26], [85, 26], [79, 12, 68, 5, 53, 5],
      [31, 5, 17, 24, 17, 50], [17, 77, 32, 95, 54, 95],
      [64, 95, 73, 92, 79, 88], [79, 72], [79, 62, 76, 59, 65, 58],
      [65, 55], [101, 55], [101, 58], [96, 59, 93, 62, 93, 72], [93, 90],
      [81, 97, 67, 101, 52, 101], [20, 101, 1, 80, 1, 51],
      [1, 21, 22, -1, 52, -1], [66, -1, 76, 3, 80, 5], [84, 5],
    ]] },
    N: { width: 97, rings: [[
      [0, 0], [24, 0], [78, 75], [78, 18], [78, 8, 75, 5, 65, 3], [65, 0],
      [97, 0], [97, 3], [88, 5, 85, 8, 85, 18], [85, 100], [78, 100],
      [19, 19], [19, 82], [19, 92, 22, 95, 32, 97], [32, 100], [0, 100],
      [0, 97], [9, 95, 12, 92, 12, 82], [12, 16], [12, 8, 8, 5, 0, 3],
    ]] },
  };
  const tracking = 14;
  const heroGlyphs = [..."TYLER"].map(letter => glyphs[letter]);
  const wordWidth = heroGlyphs.reduce((sum, glyph) => sum + glyph.width + tracking, -tracking);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const smartphone = window.matchMedia("(max-width: 40rem)");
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
      grainContext.fillStyle = index % 2 ? "#ffffff09" : "#0c18230c";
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
  let mobileMotionChoice = null;
  let animation = 0;
  let elapsed = 0;
  let previous = 0;
  const studioBeams = [...(scene?.querySelectorAll(".studio-beam") || [])];
  const studioFloor = scene?.querySelector(".studio-floor-light");
  const beamBases = [-50, 48, -28, 30];
  const beamMotion = studioBeams.map((element, index) => ({
    element, base: beamBases[index], from: beamBases[index], target: beamBases[index],
    intensityFrom: 1, intensityTarget: 1, start: 0, duration: 0,
  }));
  let lightFrame = 0;
  let lightPrevious = 0;
  let lightElapsed = 0;
  let lightSweep = .5;
  let lightIntensity = 1;

  function nextAngle(beam) {
    let target;
    do {
      target = beam.base - 65 + Math.random() * 130;
    } while (Math.abs(target - beam.from) < 32);
    return target;
  }

  function drawLights() {
    if (!beamMotion.length) return;
    const intensities = [];
    const angles = beamMotion.map(beam => {
      if (!beam.duration) {
        beam.target = nextAngle(beam);
        beam.intensityTarget = .75 + Math.random() * .65;
        beam.duration = 1800 + Math.random() * 1600;
      }
      const progress = Math.min(1, (lightElapsed - beam.start) / beam.duration);
      const ease = progress * progress * (3 - 2 * progress);
      const angle = beam.from + (beam.target - beam.from) * ease;
      const intensity = beam.intensityFrom + (beam.intensityTarget - beam.intensityFrom) * ease;
      intensities.push(intensity);
      beam.element.style.transform = `rotate(${angle.toFixed(2)}deg)`;
      beam.element.style.opacity = ((smartphone.matches ? .52 : .68) * intensity).toFixed(3);
      if (progress === 1) {
        beam.from = beam.target;
        beam.intensityFrom = beam.intensityTarget;
        beam.target = nextAngle(beam);
        beam.intensityTarget = .75 + Math.random() * .65;
        beam.start = lightElapsed;
        beam.duration = 1800 + Math.random() * 1600;
      }
      return angle;
    });
    // The upper right projector drives the sweep across both metal signatures.
    lightSweep = Math.max(0, Math.min(1, (angles[3] + 35) / 130));
    lightIntensity = intensities[3] ?? 1;
    document.body.style.setProperty("--studio-sweep", `${(lightSweep * 100).toFixed(2)}%`);
    document.body.style.setProperty("--studio-glint-opacity", (.7 * lightIntensity).toFixed(3));
    if (studioFloor) {
      const shift = (angles[0] + 50) * 1.3 + (angles[1] - 48) * 1.3 + (angles[3] - 30) * .8;
      studioFloor.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0)`;
      studioFloor.style.opacity = ((.58 + .13 * lightSweep) *
        (intensities.reduce((sum, intensity) => sum + intensity, 0) / intensities.length)).toFixed(3);
    }
  }

  function tickLights(now) {
    lightFrame = requestAnimationFrame(tickLights);
    if (lightPrevious && now - lightPrevious < 32) return;
    lightElapsed += lightPrevious ? Math.min(now - lightPrevious, 100) : 0;
    lightPrevious = now;
    drawLights();
  }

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
  const letters = heroGlyphs.map(glyph => {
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
        const face = surface.map(point => project(point, 17));
        const rim = wall.map(point => project(point, 14.5));
        const backRim = wall.map(point => project(point, -14.5));
        const back = surface.map(point => project(point, -17));
        front.push(face);
        rear.push([...back].reverse());

        for (let index = 0; index < wall.length; index++) {
          const next = (index + 1) % wall.length;
          const [nx, ny] = normals[index];
          const light = nx * (-.35 * cosY + .48 * sinY) + ny * .68;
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
    // The amber projector and silvery blue bounce from the original lettering.
    const metal = target.createLinearGradient(0, centerY - 64 * scale, 0, centerY + 69 * scale);
    metal.addColorStop(0, "#f3d9b8");
    metal.addColorStop(.31, "#a5bed4");
    metal.addColorStop(.49, "#dce8f1");
    metal.addColorStop(.52, "#6a839c");
    metal.addColorStop(.83, "#b4c6d6");
    metal.addColorStop(1, "#7d95ae");

    const sheen = target.createLinearGradient(sweep - width * .17, centerY + 89 * scale,
      sweep + width * .17, centerY - 89 * scale);
    sheen.addColorStop(0, "#ffe8c700");
    sheen.addColorStop(.39, "#ffe8c700");
    sheen.addColorStop(.52, "#ffe8c7c7");
    sheen.addColorStop(.64, "#ffe8c700");
    sheen.addColorStop(1, "#ffe8c700");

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
          target.save();
          target.globalAlpha = .7 * lightIntensity;
          target.fillStyle = sheen;
          target.fill("evenodd");
          target.restore();
          if (brushedMetal) {
            target.fillStyle = brushedMetal;
            target.fill("evenodd");
          }
        }
      } else {
        const brightness = material === "bevel" ? 59 + 34 * light : 34 + 27 * light;
        const saturation = material === "bevel" ? 17 : 24;
        target.fillStyle = `hsl(211, ${saturation}%, ${Math.max(14, Math.min(93, brightness))}%)`;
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
    // Let the steel catch the same slow sweep as the moving studio beams.
    const sweep = width * (-.22 + 1.44 * lightSweep);
    const faces = projectWord(yaw, pitch, scale, centerX, centerY);

    context.clearRect(0, 0, width, height);

    // Avoid a detached floor shadow and reflection crossing the chair on phones.
    if (!smartphone.matches) {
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

      if (reflectionContext) {
        const squeeze = .34;
        const origin = floor + squeeze * (centerY + 49 * scale);
        reflectionContext.clearRect(0, 0, width, height);
        reflectionContext.save();
        reflectionContext.translate(0, origin);
        reflectionContext.scale(1, -squeeze);
        paintFaces(reflectionContext, faces, centerY, scale, sweep, true);
        reflectionContext.restore();

        const fade = reflectionContext.createLinearGradient(0, floor + 5 * scale, 0, floor + 38 * scale);
        fade.addColorStop(0, "#ffffff32");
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
    }
    paintFaces(context, faces, centerY, scale, sweep, false);
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    ({ width, height } = bounds);
    const layout = window.getComputedStyle(stage);
    centerRatio = Number.parseFloat(layout.getPropertyValue("--lettering-center")) || .32;
    floorRatio = Number.parseFloat(layout.getPropertyValue("--lettering-floor")) || .74;
    if (wordControl) {
      const scale = Math.min(width * .84 / wordWidth, height * .0035);
      const hitWidth = wordWidth * scale + 24;
      const hitHeight = 120 * scale + 16;
      Object.assign(wordControl.style, {
        left: `${bounds.left + width * .51 - hitWidth / 2}px`,
        top: `${bounds.top + height * centerRatio - hitHeight / 2}px`,
        width: `${hitWidth}px`, height: `${hitHeight}px`,
      });
    }
    const density = Math.min(window.devicePixelRatio || 1, smartphone.matches ? 1.5 : 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    reflection.width = canvas.width;
    reflection.height = canvas.height;
    reflectionContext?.setTransform(density, 0, 0, density, 0, 0);
    draw(motionEnabled() ? elapsed : 0);
    if (width && height) stage.classList.add("is-rendered");
  }

  function resizeStudioLights() {
    const lights = scene?.querySelector(".studio-lights");
    if (!lights) return;
    const { width: sceneWidth, height: sceneHeight } = scene.getBoundingClientRect();
    const scale = Math.max(sceneWidth / 1536, sceneHeight / 1024);
    const style = getComputedStyle(scene);
    const x = (sceneWidth - 1536 * scale) * Number(style.getPropertyValue("--studio-x"));
    const y = (sceneHeight - 1024 * scale) * Number(style.getPropertyValue("--studio-y"));
    lights.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
    if (smartphone.matches && sceneWidth && sceneHeight) {
      // Match the exact background cover crop instead of mixing vh/dvh with
      // fixed-element coordinates while the mobile toolbar changes height.
      document.body.style.setProperty("--studio-unit", `${scale}px`);
      document.body.style.setProperty("--studio-left", `${x}px`);
      document.body.style.setProperty("--studio-top", `${y}px`);
    } else if (document.body.style.getPropertyValue("--studio-unit")) {
      for (const property of ["--studio-unit", "--studio-left", "--studio-top"]) {
        document.body.style.removeProperty(property);
      }
    }
  }

  // Keep the side signature flat and readable. Both signatures share the same outlines.
  function drawSignature() {
    const name = document.querySelector(".rail-name");
    const label = name?.querySelector("canvas");
    const ink = label?.getContext("2d");
    if (!ink) return;

    function resizeSignature() {
      const { width: availableWidth, height: availableHeight } = label.getBoundingClientRect();
      if (!availableWidth || !availableHeight) return;
      const stacked = getComputedStyle(name).getPropertyValue("--name-lines").trim() === "2";
      const rows = stacked ? ["TYLER", "CALAGANE"] : ["TYLER CALAGANE"];
      const spacing = 7;
      const wordSpace = 34;
      const lineHeight = 126;
      const artworkHeight = (rows.length - 1) * lineHeight + 102;
      const longest = Math.max(...rows.map(row => [...row].reduce((sum, character) =>
        sum + (glyphs[character] ? glyphs[character].width + spacing : wordSpace), -spacing)));
      const size = Math.min((availableWidth - 3) / longest, (availableHeight - 3) / artworkHeight);
      const density = Math.min(window.devicePixelRatio || 1, 3);
      label.width = Math.round(availableWidth * density);
      label.height = Math.round(availableHeight * density);
      ink.setTransform(size * density, 0, 0, size * density, density, 1.5 * density);

      rows.forEach((row, index) => {
        ink.save();
        ink.translate(0, index * lineHeight);
        const silver = ink.createLinearGradient(0, 0, 0, 100);
        silver.addColorStop(0, "#f5f4ed");
        silver.addColorStop(.55, "#eef3f8");
        silver.addColorStop(1, "#b5c5d3");
        ink.fillStyle = silver;
        let x = 0;
        for (const character of row) {
          const glyph = glyphs[character];
          if (!glyph) {
            x += wordSpace;
            continue;
          }
          ink.beginPath();
          for (const [[startX, startY], ...segments] of glyph.rings) {
            ink.moveTo(x + startX, startY);
            for (const segment of segments) {
              if (segment.length === 2) ink.lineTo(x + segment[0], segment[1]);
              else ink.bezierCurveTo(x + segment[0], segment[1], x + segment[2], segment[3], x + segment[4], segment[5]);
            }
            ink.closePath();
          }
          ink.fill("evenodd");
          x += glyph.width + spacing;
        }
        ink.restore();
      });
      name.classList.add("has-lettering");
    }

    resizeSignature();
    if (typeof ResizeObserver === "function") new ResizeObserver(resizeSignature).observe(name);
    else window.addEventListener("resize", resizeSignature);
  }

  function tick(now) {
    if (smartphone.matches && previous && now - previous < 32) {
      animation = window.requestAnimationFrame(tick);
      return;
    }
    elapsed += previous ? Math.min(now - previous, 100) : 0;
    previous = now;
    draw(elapsed);
    animation = window.requestAnimationFrame(tick);
  }

  function motionEnabled() {
    return smartphone.matches && mobileMotionChoice !== null
      ? mobileMotionChoice : !reducedMotion.matches && !paused;
  }

  function syncMotion() {
    const enabled = motionEnabled();
    const ambientMotion = enabled && !document.hidden &&
      (smartphone.matches ? document.body.dataset.rubrique === "accueil" : seen);
    const moving = ambientMotion && !document.body.hasAttribute("data-monogramme");
    scene?.classList.toggle("is-moving", ambientMotion);
    control.hidden = reducedMotion.matches && !smartphone.matches;
    control.setAttribute("aria-pressed", String(enabled));
    control.title = enabled ? "Mettre les animations en pause" : "Lancer les animations";
    control.setAttribute("aria-label", control.title);

    if (moving) {
      if (!animation) animation = window.requestAnimationFrame(tick);
    } else {
      window.cancelAnimationFrame(animation);
      animation = 0;
      previous = 0;
      if (!enabled && reducedMotion.matches) draw(0);
    }
    if (ambientMotion) {
      if (!lightFrame) lightFrame = requestAnimationFrame(tickLights);
    } else {
      cancelAnimationFrame(lightFrame);
      lightFrame = 0;
      lightPrevious = 0;
      if (!enabled && reducedMotion.matches) {
        for (const beam of beamMotion) {
          beam.element.style.transform = `rotate(${beam.base}deg)`;
          beam.element.style.opacity = ".38";
        }
        lightSweep = .5;
        lightIntensity = 1;
        document.body.style.setProperty("--studio-sweep", "50%");
        document.body.style.setProperty("--studio-glint-opacity", ".7");
        if (studioFloor) {
          studioFloor.style.transform = "translate3d(0, 0, 0)";
          studioFloor.style.opacity = ".38";
        }
      }
    }
  }

  control.addEventListener("click", () => {
    if (smartphone.matches) mobileMotionChoice = !motionEnabled();
    else paused = !paused;
    syncMotion();
  });
  document.addEventListener("visibilitychange", syncMotion);
  document.addEventListener("monogramme:change", () => {
    if (smartphone.matches) resize();
    syncMotion();
  });
  reducedMotion.addEventListener("change", () => {
    mobileMotionChoice = null;
    syncMotion();
  });
  function updateLayout() {
    resizeStudioLights();
    resize();
    syncMotion();
  }
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(resize).observe(stage);
    if (scene) new ResizeObserver(resizeStudioLights).observe(scene);
  }
  if (typeof IntersectionObserver === "function") {
    new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      syncMotion();
    }).observe(stage);
  } else seen = true;
  window.addEventListener("resize", updateLayout);
  window.addEventListener("pageshow", updateLayout);
  window.addEventListener("hashchange", syncMotion);
  smartphone.addEventListener("change", updateLayout);

  resize();
  resizeStudioLights();
  drawSignature();
  syncMotion();
})();
