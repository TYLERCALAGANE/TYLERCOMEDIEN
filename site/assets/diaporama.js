(() => {
  const dialog = document.querySelector(".slideshow");
  if (!dialog) return;

  const current = dialog.querySelector(".slideshow-image-current");
  const incoming = dialog.querySelector(".slideshow-image-next");
  const caption = dialog.querySelector(".slideshow-caption");
  const counter = dialog.querySelector(".slideshow-count");
  const closeButton = dialog.querySelector(".slideshow-close");
  const frame = dialog.querySelector(".slideshow-frame");
  window.TylerFrames.decorate(frame);
  const interval = 5000;
  let photos = [];
  let index = 0;
  let timer;
  let transition;
  let sourceButton;
  let previousOverflow;
  let request = 0;
  const loaded = new Map();

  function load(photo) {
    if (!loaded.has(photo.src)) {
      loaded.set(photo.src, new Promise(resolve => {
        const image = new Image();
        image.onload = () => resolve({ naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight });
        image.onerror = () => { loaded.delete(photo.src); resolve(null); };
        image.src = photo.src;
      }));
    }
    return loaded.get(photo.src);
  }

  function schedule() {
    clearTimeout(timer);
    if (!document.hidden && !dialog.hidden) timer = setTimeout(() => show(index + 1), interval);
  }

  async function show(nextIndex, first = false) {
    if (!photos.length || dialog.hidden) return;
    clearTimeout(timer);
    clearTimeout(transition);
    const version = ++request;
    // Finish any interrupted crossfade before preparing another photo.
    if (incoming.classList.contains("visible")) {
      current.src = incoming.src;
      current.alt = incoming.alt;
    }
    incoming.classList.remove("visible");
    current.classList.remove("fading");
    const next = ((nextIndex % photos.length) + photos.length) % photos.length;
    index = next;
    const photo = photos[index];
    const image = await load(photo);
    if (version !== request || dialog.hidden) return;
    if (!image) {
      caption.textContent = "Cette photo n’est pas disponible. Vous pouvez passer à la suivante.";
      counter.textContent = `${index + 1} / ${photos.length}`;
      schedule();
      return;
    }
    window.TylerFrames.setRatio(frame, image.naturalWidth, image.naturalHeight);
    caption.textContent = photo.title;
    counter.textContent = `${index + 1} / ${photos.length}`;

    if (first || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.src = photo.src;
      current.alt = photo.alt;
    } else {
      incoming.src = photo.src;
      incoming.alt = photo.alt;
      // Commit the transparent state before the next fade, even on rapid clicks.
      void incoming.offsetWidth;
      incoming.classList.add("visible");
      current.classList.add("fading");
      transition = setTimeout(() => {
        current.src = photo.src;
        current.alt = photo.alt;
        incoming.classList.remove("visible");
        current.classList.remove("fading");
      }, 700);
    }
    schedule();
    load(photos[(index + 1) % photos.length]);
  }

  function close() {
    request++;
    clearTimeout(timer);
    clearTimeout(transition);
    dialog.hidden = true;
    document.body.style.overflow = previousOverflow;
    sourceButton?.focus({ preventScroll: true });
  }

  for (const section of [document.querySelector("#book-photo"), document.querySelector("#performeur")]) {
    const button = section?.querySelector(".slideshow-start");
    if (!button) continue;
    button.addEventListener("click", () => {
      photos = [...section.querySelectorAll(".fiche:not([hidden]) .media img")].map(image => ({
        src: image.currentSrc || image.src,
        alt: image.alt,
        title: image.closest(".fiche").querySelector("h3, h4")?.textContent || image.alt,
      }));
      if (!photos.length) return;
      sourceButton = button;
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      dialog.hidden = false;
      current.removeAttribute("src");
      incoming.removeAttribute("src");
      incoming.classList.remove("visible");
      current.classList.remove("fading");
      caption.textContent = "Chargement de la photo…";
      index = 0;
      show(0, true);
      closeButton.focus({ preventScroll: true });
    });
  }

  dialog.querySelector(".slideshow-previous").addEventListener("click", () => show(index - 1));
  dialog.querySelector(".slideshow-following").addEventListener("click", () => show(index + 1));
  closeButton.addEventListener("click", close);
  dialog.addEventListener("click", event => {
    if (event.target === dialog) close();
  });
  document.addEventListener("keydown", event => {
    if (dialog.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      show(index + (event.key === "ArrowRight" ? 1 : -1));
    } else if (event.key === "Tab") {
      const buttons = [...dialog.querySelectorAll("button")];
      const next = buttons.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1);
      if (next < 0 || next >= buttons.length) {
        event.preventDefault();
        buttons[(next + buttons.length) % buttons.length].focus();
      }
    }
  });
  document.addEventListener("visibilitychange", schedule);
})();
