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
  const imageURL = new URL("chat-plateau-aller-retour.webp", document.currentScript.src);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const smartphone = matchMedia("(max-width: 40rem)");
  // The walk is articulated from one profile. The other actions use
  // registered key poses with eleven intermediate images per transition.
  const pairs = [
    [5, 6], [6, 7], [7, 6], [6, 5], [5, 8], [8, 9], [9, 10], [10, 11],
    [11, 12], [12, 9], [9, 13], [13, 5], [5, 14], [14, 15], [15, 16],
    [16, 17], [17, 18], [18, 19], [19, 20], [20, 21], [21, 22],
    [22, 23], [23, 24], [24, 22],
  ];
  const inbetweens = 11;
  const pairKey = (from, to) => from + ":" + to;
  const transitions = new Map(pairs.map(([from, to], i) => [pairKey(from, to), 25 + i * inbetweens]));
  const walkFrames = 64;
  const quarter = walkFrames / 4;
  const walkStart = 25 + pairs.length * inbetweens;
  const leavingRest = walkStart + walkFrames;
  const comingToRest = leavingRest + quarter + 1;
  const turnedLeft = comingToRest + quarter + 1;
  const descending = turnedLeft + 1;
  const returnPairs = [[19, turnedLeft], [19, 14], [14, descending], [descending, 17], [17, 5]];
  returnPairs.forEach(([from, to], i) => {
    transitions.set(pairKey(from, to), descending + 1 + i * inbetweens);
  });
  const blinkInterval = 5;
  const blinkLead = .20;
  const blinkDuration = .62;
  const chairRest = 3 * blinkInterval + blinkDuration - blinkLead;
  const offstageRest = 5;
  const columns = 16;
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
    const step = Math.round(smooth(limit(p, 0, 1)) * (inbetweens + 1));
    if (!step || from === to) return from;
    if (step === inbetweens + 1) return to;
    const transition = transitions.get(pairKey(from, to));
    if (transition !== undefined) return transition + step - 1;
    const reversed = transitions.get(pairKey(to, from));
    return reversed === undefined ? (p < .5 ? from : to) : reversed + inbetweens - step;
  }

  function restingFrame(seconds) {
    if (seconds < blinkInterval - blinkLead) return 22;
    const blink = (seconds + blinkLead) % blinkInterval;
    if (blink < .15) return frame(22, 23, blink / .15);
    if (blink < .25) return 23;
    if (blink < .42) return frame(23, 24, (blink - .25) / .17);
    if (blink < blinkDuration) return frame(24, 22, (blink - .42) / .20);
    return 22;
  }

  function buildTimeline(g) {
    const actions = [];
    let end = 0;
    let facing = 1;
    function add(duration, pose, from, to = from, { move = smooth, onChair = false, arc = 0 } = {}) {
      actions.push({ start: end, end: end + duration, pose, from, to, move, onChair, facing, arc });
      end += duration;
    }
    function play(poses, durations, at, onChair = false) {
      for (let index = 0; index < durations.length; index++) {
        const from = poses[index];
        const to = poses[index + 1];
        add(durations[index], p => frame(from, to, p), at, at, { onChair });
      }
    }
    function walk(from, to, { entering = false, exiting = false } = {}) {
      // The planted portion of each stride moves backwards in the sprite
      // by the same distance the cat travels across the floor.
      const distance = Math.abs(to.x - from.x) / g.scale;
      const cycles = Math.max(1, Math.round(distance / 55.68));
      const speed = 67;
      const ramp = Math.min(.82, distance / speed * .42);
      const duration = distance / speed + (entering || exiting ? .5 : 1) * ramp;
      // Integral of a cosine velocity ramp, with zero acceleration at both joins.
      const rampDistance = t => .5 * speed * (t - ramp / Math.PI * Math.sin(Math.PI * t / ramp));
      function travel(p) {
        if (p <= 0 || !distance) return 0;
        if (p >= 1) return 1;
        const t = p * duration;
        if (!entering && t < ramp) return rampDistance(t) / distance;
        if (!exiting && t > duration - ramp) return 1 - rampDistance(duration - t) / distance;
        return speed * (t - (entering ? 0 : .5 * ramp)) / distance;
      }
      add(duration, p => {
        const sample = Math.round(travel(p) * cycles * walkFrames);
        const remaining = cycles * walkFrames - sample;
        if (!entering && sample < quarter) return leavingRest + sample;
        if (!exiting && remaining <= quarter) return comingToRest + quarter - remaining;
        return walkStart + sample % walkFrames;
      }, from, to, { move: travel });
    }

    function lookAtPhoto(at) {
      play([5, 6, 7, 7, 6, 5], [.36, .34, .86, .32, .36], at);
    }

    function tapLogo(at) {
      play([5, 8, 9, 9], [.36, .45, .48], at);
      // Three light taps with slightly different reaches and a pause between them.
      for (const [reach, pause] of [[.92, .18], [1, .24], [.85, .42]]) {
        play([9, 10], [.28], at);
        add(.24, p => frame(10, 11, reach * p), at);
        add(.08, () => frame(10, 11, reach), at);
        add(.23, p => frame(10, 11, reach * (1 - p)), at);
        play([10, 9, 9], [.24, pause], at);
      }
      play([9, 13, 5], [.32, .39], at);
    }

    walk(g.entry, g.easel, { entering: true });
    lookAtPhoto(g.easel);
    walk(g.easel, g.logo);
    tapLogo(g.logo);
    walk(g.logo, g.takeoff);
    play([5, 14, 14], [.33, .24], g.takeoff);

    add(.72, p => {
      if (p < .28) return frame(14, 15, p / .28);
      if (p < .64) return frame(15, 16, (p - .28) / .36);
      return frame(16, 17, (p - .64) / .36);
    }, g.takeoff, g.landing, { move: p => p, arc: g.arc });
    add(.35, p => frame(17, 18, p), g.landing, g.turn, { onChair: true });
    play([18, 19, 20, 21, 22], [.39, .46, .39, .50], g.turn, true);
    add(chairRest, p => restingFrame(p * chairRest), g.turn, g.turn, { onChair: true });
    play([22, 21, 20, 19, turnedLeft], [.36, .38, .44, .54], g.turn, true);

    facing = -1;
    play([19, 14, 14], [.42, .20], g.turn, true);
    add(.65, p => {
      if (p < .48) return frame(14, descending, p / .48);
      return frame(descending, 17, (p - .48) / .52);
    }, g.turn, g.drop, { move: p => p, arc: g.arc * .5 });
    play([17, 5], [.42], g.drop);
    walk(g.drop, g.logoReturn);
    tapLogo(g.logoReturn);
    walk(g.logoReturn, g.easelReturn);
    lookAtPhoto(g.easelReturn);
    walk(g.easelReturn, g.entry, { exiting: true });
    add(offstageRest, () => 5, g.entry);

    return { actions, end };
  }

  function resize() {
    if (!loaded || home.hidden) return;
    const w = document.documentElement.clientWidth;
    const h = smartphone.matches ? document.querySelector(".decor").getBoundingClientRect().height : document.documentElement.clientHeight;
    const seat = chair.getBoundingClientRect();
    const easelBox = easel.getBoundingClientRect();
    const photoBox = photo.getBoundingClientRect();
    const title = lettering.getBoundingClientRect();
    if (!w || !h || !seat.width || !photoBox.width) return;

    const sceneUnit = seat.width / 212;
    const scale = Math.min(sceneUnit * .94, w / 530) * 1.05;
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
    // On the return leg, approach each prop from the right so the left-facing
    // muzzle and raised paw still point toward the portrait and the T.
    const returnLogoX = limit(tFoot + 47 * scale, logoX + 25 * scale,
      Math.max(logoX + 25 * scale, seatX - 126 * scale));
    const returnEaselX = limit(photoX + 49 * scale, easelX, returnLogoX - 20 * scale);
    const dropX = Math.max(returnLogoX + 26 * scale, seatX - 107 * scale);
    const logoY = mix(approachY, chairFloor, .38);

    const nav = navigation?.getBoundingClientRect();
    const sideRail = nav && nav.width < w * .5;
    const entryY = sideRail ? limit(nav.bottom + 71 * scale, approachY, h - 24 * scale) : approachY;
    geometry = {
      scale, entry: { x: -79 * scale, y: entryY },
      easel: { x: easelX, y: approachY },
      railEnd: sideRail ? Math.min(easelX - 1, nav.right - 32 * scale) : 0,
      logo: { x: logoX, y: logoY },
      logoReturn: { x: returnLogoX, y: logoY },
      easelReturn: { x: returnEaselX, y: approachY },
      takeoff: { x: takeoffX, y: chairFloor },
      drop: { x: dropX, y: chairFloor },
      landing: { x: seatX + 3 * scale, y: seatY },
      turn: { x: seatX - 4 * scale, y: seatY },
      arc: 55 * sceneUnit,
    };
    const oldTimeline = timeline;
    timeline = buildTimeline(geometry);
    if (oldTimeline) {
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
    const settled = reducedMotion.matches && (!smartphone.matches || control.getAttribute("aria-pressed") !== "true");
    const action = settled ? null : timeline.actions.find(item => elapsed < item.end);
    const p = action ? limit((elapsed - action.start) / (action.end - action.start), 0, 1) : 1;
    const progress = action?.move(p) ?? 1;
    const jumping = Boolean(action?.arc);
    const fromChair = action?.from === g.turn;
    const facing = action?.facing ?? 1;
    const elevation = jumping ? 4 * action.arc * p * (1 - p) : 0;
    const x = action ? mix(action.from.x, action.to.x, progress) : g.turn.x;
    let groundProgress = progress;
    if (action?.from === g.entry && action.to === g.easel) {
      groundProgress = smooth(limit((x - g.railEnd) / (g.easel.x - g.railEnd), 0, 1));
    } else if (action?.to === g.entry && action.from === g.easelReturn) {
      groundProgress = 1 - smooth(limit((x - g.railEnd) / (g.easelReturn.x - g.railEnd), 0, 1));
    }
    const y = action ? mix(action.from.y, action.to.y, groundProgress) - elevation : g.turn.y;
    const onChair = settled || action?.onChair;
    const shadowProgress = jumping ? (fromChair ? 1 - p : p) : Number(Boolean(onChair));
    if (x !== lastX || y !== lastY || shadowProgress !== lastProgress) {
      lastX = x;
      lastY = y;
      lastProgress = shadowProgress;
      cat.style.transform = "translate3d(" + (x - centerX * g.scale) + "px," +
        (y - centerY * g.scale) + "px,0)";
      const shadowY = jumping ? mix(g.takeoff.y, g.turn.y, shadowProgress) : y;
      const shadowWidth = (mix(96, 76, shadowProgress) + elevation / g.scale * .28) * g.scale;
      const shadowHeight = (mix(17, 12, shadowProgress) + elevation / g.scale * .09) * g.scale;
      const opacity = mix(.83, .68, shadowProgress) - (jumping ? .55 * Math.sin(Math.PI * p) : 0);
      Object.assign(shadow.style, {
        width: shadowWidth + "px",
        height: shadowHeight + "px",
        opacity: String(opacity),
        transform: "translate3d(" + (x - shadowWidth / 2) + "px," +
          (shadowY - shadowHeight / 2) + "px,0)",
      });
    }

    const reflect = !smartphone.matches && !onChair && !jumping;
    const index = action ? action.pose(p) : 22;
    const picture = index * 4 + Number(reflect) * 2 + Number(facing < 0);
    if (picture === drawnFrame) return;
    drawnFrame = picture;
    const sx = index % columns * tileWidth;
    const sy = Math.floor(index / columns) * tileHeight;
    context.clearRect(0, 0, cat.width, cat.height);
    if (reflect) {
      context.save();
      context.translate(centerX, centerY + 2);
      context.scale(facing, -.28);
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
    context.save();
    context.translate(centerX, centerY);
    context.scale(facing, 1);
    context.drawImage(sheet, sx, sy, tileWidth, tileHeight, -anchorX, -anchorY, tileWidth, tileHeight);
    context.restore();
  }

  function tick(now) {
    if (previous !== undefined && timeline) {
      elapsed = (elapsed + (now - previous) / 1000) % timeline.end;
    }
    previous = now;
    paint();
    animation = requestAnimationFrame(tick);
  }

  function sync() {
    const onHome = !home.hidden;
    if (onHome && !sheet.src) sheet.src = imageURL.href;
    const visible = loaded && onHome;
    const running = visible && !document.hidden && (smartphone.matches || !reducedMotion.matches) &&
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
  smartphone.addEventListener("change", sync);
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
  if (typeof ResizeObserver === "function") new ResizeObserver(resize).observe(document.documentElement);
  window.addEventListener("resize", resize);
  window.addEventListener("pageshow", () => { resize(); sync(); });
  sync();
})();
