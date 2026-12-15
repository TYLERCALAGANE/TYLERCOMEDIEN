(() => {
  const dialog = document.querySelector(".slideshow");
  if (!dialog) return;

  const current = dialog.querySelector(".slideshow-image-current");
  const incoming = dialog.querySelector(".slideshow-image-next");
  const caption = dialog.querySelector(".slideshow-caption");
  const counter = dialog.querySelector(".slideshow-count");
  const closeButton = dialog.querySelector(".slideshow-close");
  const interval = 5000;
  let photos = [];
  let index = 0;
  let timer;
  let transition;
  let sourceButton;
  let previousOverflow;

  function schedule() {
    clearTimeout(timer);
    if (!document.hidden && !dialog.hidden) timer = setTimeout(() => show(index + 1), interval);
  }

  function show(nextIndex) {
    if (!photos.length || dialog.hidden) return;
    clearTimeout(transition);
    incoming.classList.remove("visible");
    const next = ((nextIndex % photos.length) + photos.length) % photos.length;
    index = next;
    const photo = photos[index];
    incoming.src = photo.src;
    incoming.alt = photo.alt;
    caption.textContent = photo.title;
    counter.textContent = `${index + 1} / ${photos.length}`;

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.src = photo.src;
      current.alt = photo.alt;
    } else {
      incoming.classList.add("visible");
      transition = setTimeout(() => {
        current.src = photo.src;
        current.alt = photo.alt;
        incoming.classList.remove("visible");
      }, 700);
    }
    schedule();
  }

  function close() {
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
      current.src = photos[0].src;
      current.alt = photos[0].alt;
      index = 0;
      show(0);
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
