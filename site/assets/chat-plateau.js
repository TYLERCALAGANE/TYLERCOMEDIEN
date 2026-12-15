(() => {
  const cat = document.querySelector(".studio-cat");
  const shadow = document.querySelector(".studio-cat-shadow");
  const home = cat?.closest("#accueil");
  const easel = home?.querySelector(".studio-easel");
  const photo = home?.querySelector(".studio-photo");
  const chair = home?.querySelector(".studio-chair");
  const lettering = document.querySelector(".hero-lettering");
  const monogram = document.querySelector(".monogram-front");
  const navigation = document.querySelector(".rubriques-nav");
  const control = document.querySelector(".hero-motion");
  const context = cat?.getContext("2d");
  if (!context || !shadow || !home || !easel || !photo || !chair || !lettering || !control) return;

  const sheet = new Image();
  const imageURL = new URL("chat-plateau.webp", document.currentScript.src);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  // Each numbered pose is followed in the atlas by four motion-compensated
  // in-betweens per pair. All frames share the same ground registration point.
  const pairs = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [4, 5], [5, 0],
    [5, 6], [6, 7], [7, 6], [6, 5], [5, 8], [8, 9], [9, 10],
    [10, 11], [11, 12], [12, 9], [9, 13], [13, 5], [5, 14],
    [14, 15], [15, 16], [16, 17], [17, 18], [18, 19], [19, 20],
    [20, 21], [21, 22], [22, 23], [23, 24], [24, 22],
  ];
  const transitions = new Map(pairs.map(([from, to], index) => [from * 25 + to, 25 + index * 4]));
  const tileWidth = 148;
  const tileHeight = 143;
  const anchorX = 74;
  const anchorY = 131;
  const centerX = 102;
  const centerY = 151;
  const limit = (value, min, max) => Math.min(max, Math.max(min, value));
  const mix = (from, to, p) => from + (to - from) * p;
  const smooth = p => p * p * (3 - 2 * p);
  let timeline;
  let geometry;
  let elapsed = 0;
  let previous;
  let animation = 0;
  let loaded = false;
  let drawnFrame;
  let lastX;
  let lastY;
  let lastProgress;

  function frame(from, to, p) {
    const step = Math.round(limit(p, 0, 1) * 5);
    if (!step || from === to) return from;
    if (step === 5) return to;
    const transition = transitions.get(from * 25 + to);
    return transition === undefined ? (step < 3 ? from : to) : transition + step - 1;
  }

  function buildTimeline(g) {
    const actions = [];
    let end = 0;
    function add(duration, pose, from, to = from, move = smooth, onChair = false) {
      actions.push({ start: end, end: end + duration, pose, from, to, move, onChair });
      end += duration;
    }
    function play(poses, durations, at, onChair = false) {
      for (let index = 0; index < durations.length; index++) {
        const from = poses[index];
        const to = poses[index + 1];
        add(durations[index], p => frame(from, to, p), at, at, smooth, onChair);
      }
    }
    function walk(from, to, startsStanding = true, endsStanding = true) {
      const distance = Math.max(0, to.x - from.x);
      if (distance < 1) return;
      const duration = Math.max(.52, distance / (134 * g.scale));
      const cycles = Math.max(1, Math.round(distance / (83 * g.scale)));
      const poses = [0, 1, 2, 3, 4];
      add(duration, p => {
        if (startsStanding && p < .11) return frame(5, 0, p / .11);
        if (endsStanding && p > .88) return frame(4, 5, (p - .88) / .12);
        const first = startsStanding ? .11 : 0;
        const last = endsStanding ? .88 : 1;
        const stride = limit((p - first) / (last - first), 0, 1) * (cycles * 5 - 1);
        const step = Math.floor(stride);
        return frame(poses[step % 5], poses[(step + 1) % 5], stride - step);
      }, from, to, p => p - .11 * Math.sin(2 * Math.PI * p));
    }

    walk(g.entry, g.easel, false);
    play([5, 6, 7, 7, 6, 5], [.22, .21, .53, .15, .16], g.easel);
    walk(g.easel, g.logo);
    play([5, 8, 9, 9, 10, 11, 11, 12, 9, 9, 13, 5],
      [.18, .24, .24, .18, .16, .08, .13, .18, .28, .18, .23], g.logo);
    walk(g.logo, g.takeoff);
    play([5, 14, 14], [.20, .15], g.takeoff);

    add(.66, p => {
      if (p < .28) return frame(14, 15, p / .28);
      if (p < .64) return frame(15, 16, (p - .28) / .36);
      return frame(16, 17, (p - .64) / .36);
    }, g.takeoff, g.landing, p => p, false);
    add(.24, p => frame(17, 18, p), g.landing, g.turn, smooth, true);
    play([18, 19, 20, 21, 22], [.30, .30, .24, .35], g.turn, true);

    return { actions, end };
  }

  function resize() {
    if (!loaded || home.hidden) return;
    const w = document.documentElement.clientWidth;
    const h = document.documentElement.clientHeight;
    const seat = chair.getBoundingClientRect();
    const easelBox = easel.getBoundingClientRect();
    const photoBox = photo.getBoundingClientRect();
    const title = lettering.getBoundingClientRect();
    if (!w || !h || !seat.width || !photoBox.width) return;

    const sceneUnit = seat.width / 212;
    const scale = Math.min(sceneUnit * .94, w / 530);
    // The background uses cover. Derive the chair's true seat and feet from
    // its existing hotspot so the cat follows the image through every crop.
    const seatX = seat.left + seat.width * .38;
    const seatY = seat.top + seat.height * .505;
    const chairFloor = seat.top + seat.height * .985;
    const approachY = Math.min(h - 22 * scale, easelBox.bottom + 5 * scale);
    const photoX = photoBox.left + photoBox.width * .5;
    const easelX = limit(photoX - 53 * scale, 22 * scale, Math.max(22 * scale, seatX - 186 * scale));
    const tc = document.body.getAttribute("data-monogramme") === "open" ? monogram?.getBoundingClientRect() : null;
    const tFoot = tc?.width ? tc.left + tc.width * .513 :
      title.left + title.width * .51 - Math.min(title.width * .84 / 474, title.height * .0035) * 178;
    const logoX = limit(tFoot - 47 * scale, easelX + 35 * scale,
      Math.max(easelX + 35 * scale, seatX - 109 * scale));
    const takeoffX = Math.max(logoX + 30 * scale, seatX - 94 * scale);

    const nav = navigation?.getBoundingClientRect();
    const sideRail = nav && nav.width < w * .5;
    const entryY = sideRail ? limit(nav.bottom + 71 * scale, approachY, h - 24 * scale) : approachY;
    geometry = {
      scale, entry: { x: -67 * scale, y: entryY },
      easel: { x: easelX, y: approachY },
      railEnd: sideRail ? Math.min(easelX - 1, nav.right - 32 * scale) : 0,
      logo: { x: logoX, y: mix(approachY, chairFloor, .38) },
      takeoff: { x: takeoffX, y: chairFloor },
      landing: { x: seatX + 3 * scale, y: seatY },
      turn: { x: seatX - 4 * scale, y: seatY },
      arc: 55 * sceneUnit,
    };
    const oldTimeline = timeline;
    timeline = buildTimeline(geometry);
    if (oldTimeline && elapsed >= oldTimeline.end) {
      elapsed += timeline.end - oldTimeline.end;
    } else if (oldTimeline) {
      const step = oldTimeline.actions.findIndex(action => elapsed < action.end);
      const before = oldTimeline.actions[step];
      const after = timeline.actions[step];
      if (before && after) {
        const progress = (elapsed - before.start) / (before.end - before.start);
        elapsed = mix(after.start, after.end, progress);
      }
    }
    Object.assign(cat.style, {
      width: 204 * scale + "px",
      height: 194 * scale + "px",
    });
    drawnFrame = undefined;
    lastX = lastY = lastProgress = undefined;
    paint();
  }

  function paint() {
    const g = geometry;
    if (!g) return;
    const settled = reducedMotion.matches || elapsed >= timeline.end;
    const action = settled ? null : timeline.actions.find(item => elapsed < item.end);
    const p = action ? limit((elapsed - action.start) / (action.end - action.start), 0, 1) : 1;
    const progress = action?.move(p) ?? 1;
    const jumping = action?.from === g.takeoff && action?.to === g.landing;
    const onChair = settled || action?.onChair;
    // The hind legs load before launch. The forepaws reach the seat as the
    // parabola descends, then the body's weight settles onto the fabric.
    const elevation = jumping ? 4 * g.arc * p * (1 - p) : 0;
    const x = action ? mix(action.from.x, action.to.x, progress) : g.turn.x;
    const groundProgress = action?.from === g.entry ?
      smooth(limit((x - g.railEnd) / (g.easel.x - g.railEnd), 0, 1)) : progress;
    const y = action ? mix(action.from.y, action.to.y, groundProgress) - elevation : g.turn.y;
    const idle = Math.max(0, elapsed - timeline.end);
    const blink = idle % 6.8;
    let index = action ? action.pose(p) : 22;
    if (settled && !reducedMotion.matches) {
      if (blink > 3.7 && blink < 3.85) index = frame(22, 23, (blink - 3.7) / .15);
      else if (blink >= 3.85 && blink < 3.95) index = 23;
      else if (blink >= 3.95 && blink < 4.12) index = frame(23, 24, (blink - 3.95) / .17);
      else if (blink >= 4.12 && blink < 4.32) index = frame(24, 22, (blink - 4.12) / .20);
    }
    const shadowProgress = jumping ? p : onChair ? 1 : 0;
    if (x !== lastX || y !== lastY || shadowProgress !== lastProgress) {
      lastX = x;
      lastY = y;
      lastProgress = shadowProgress;
      cat.style.transform = "translate3d(" + (x - centerX * g.scale) + "px," +
        (y - centerY * g.scale) + "px,0)";
      const floorY = jumping ? g.takeoff.y : y;
      const shadowWidth = (onChair ? 76 : 96 + elevation * .28) * g.scale;
      const shadowHeight = (onChair ? 12 : 17 + elevation * .09) * g.scale;
      Object.assign(shadow.style, {
        width: shadowWidth + "px",
        height: shadowHeight + "px",
        opacity: onChair ? ".68" : String(jumping ? .8 - .55 * p : .83),
        transform: "translate3d(" + (x - shadowWidth / 2) + "px," +
          (floorY - shadowHeight / 2) + "px,0)",
      });
    }

    const reflect = !onChair && !jumping;
    const picture = index + (reflect ? 150 : 0);
    if (picture === drawnFrame) return;
    drawnFrame = picture;
    const sx = index % 10 * tileWidth;
    const sy = Math.floor(index / 10) * tileHeight;
    context.clearRect(0, 0, cat.width, cat.height);
    if (reflect) {
      context.save();
      context.translate(centerX, centerY + 2);
      context.scale(1, -.28);
      context.globalAlpha = .17;
      context.filter = "blur(2px)";
      context.drawImage(sheet, sx, sy, tileWidth, tileHeight, -anchorX, -anchorY, tileWidth, tileHeight);
      context.restore();
      context.globalCompositeOperation = "destination-out";
      const falloff = context.createLinearGradient(0, centerY + 1, 0, centerY + 38);
      falloff.addColorStop(0, "#0000");
      falloff.addColorStop(1, "#000");
      context.fillStyle = falloff;
      context.fillRect(0, centerY + 1, cat.width, cat.height - centerY - 1);
      context.globalCompositeOperation = "source-over";
    }
    context.drawImage(sheet, sx, sy, tileWidth, tileHeight, centerX - anchorX,
      centerY - anchorY, tileWidth, tileHeight);
  }

  function tick(now) {
    if (previous !== undefined) elapsed += Math.min(.05, (now - previous) / 1000);
    previous = now;
    paint();
    animation = requestAnimationFrame(tick);
  }

  function sync() {
    const onHome = !home.hidden;
    if (onHome && !sheet.src) sheet.src = imageURL.href;
    const visible = loaded && onHome;
    const running = visible && !document.hidden && !reducedMotion.matches &&
      control.getAttribute("aria-pressed") === "true";
    cat.hidden = shadow.hidden = !visible;
    if (visible && !geometry) resize();
    if (running) {
      if (!animation) animation = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(animation);
      animation = 0;
      previous = undefined;
      if (visible) paint();
    }
  }

  sheet.addEventListener("load", () => {
    loaded = true;
    sync();
  }, { once: true });

  reducedMotion.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  document.addEventListener("monogramme:change", () => {
    const mode = document.body.getAttribute("data-monogramme");
    if (!mode || mode === "open") resize();
    sync();
  });
  control.addEventListener("click", sync);
  window.addEventListener("hashchange", () => {
    if (!home.hidden) resize();
    sync();
  });
  new ResizeObserver(resize).observe(document.documentElement);
  sync();
})();
