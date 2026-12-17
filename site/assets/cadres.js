(() => {
  // These eight pieces display the moulding from the approved easel artwork.
  // Only its rails are stretched; its corners retain their original proportions.
  function decorate(frame) {
    frame.classList.add("photo-frame");
    for (const part of ["tl", "t", "tr", "l", "r", "bl", "b", "br"]) {
      const piece = document.createElement("span");
      piece.className = `frame-piece frame-${part}`;
      piece.setAttribute("aria-hidden", "true");
      frame.append(piece);
    }
  }

  function setRatio(frame, width, height) {
    if (width > 0 && height > 0) frame.style.setProperty("--media-ratio", width / height);
  }

  window.TylerFrames = { decorate, setRatio };

  for (const video of document.querySelectorAll(".media video")) {
    video.addEventListener("play", () => {
      if (video.paused) return;
      for (const autre of document.querySelectorAll(".media video")) {
        if (autre !== video && !autre.paused) autre.pause();
      }
    });
  }

  for (const image of document.querySelectorAll("#book-photo .media img, #performeur .media img")) {
    const frame = document.createElement("div");
    frame.className = "gallery-photo";
    image.before(frame);
    frame.append(image);
    decorate(frame);
    const measure = () => setRatio(frame, image.naturalWidth, image.naturalHeight);
    image.addEventListener("load", measure);
    measure();
  }

  for (const video of document.querySelectorAll("#a-lecran .media video, #performeur .media video")) {
    const frame = document.createElement("div");
    frame.className = "video-clap";
    const slate = document.createElement("span");
    slate.className = "clap-slate";
    slate.textContent = "TYLER CALAGANE";
    slate.setAttribute("aria-hidden", "true");
    video.before(frame);
    frame.append(video, slate);
    const ouvrirClap = () => frame.classList.add("is-playing");
    const fermerClap = () => frame.classList.remove("is-playing");
    video.addEventListener("playing", ouvrirClap);
    for (const event of ["pause", "ended", "emptied", "error"]) {
      video.addEventListener(event, fermerClap);
    }
    if (!video.paused && !video.ended && video.readyState >= 2) ouvrirClap();
    let hasMetadata = false;
    const measure = () => {
      if (!video.videoWidth || !video.videoHeight) return;
      hasMetadata = true;
      setRatio(frame, video.videoWidth, video.videoHeight);
    };
    video.addEventListener("loadedmetadata", measure);
    video.addEventListener("resize", measure);
    measure();
    if (video.poster) {
      const poster = new Image();
      poster.onload = () => {
        if (!hasMetadata) setRatio(frame, poster.naturalWidth, poster.naturalHeight);
      };
      poster.src = video.poster;
    }
    // Read the intrinsic dimensions before playback, without starting the video.
    video.preload = "metadata";
  }
})();
