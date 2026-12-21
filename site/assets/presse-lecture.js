(() => {
  for (const lecteur of document.querySelectorAll(".presse-pdf")) {
    const cadre = lecteur.querySelector(".presse-pdf-lecteur");
    const valeur = lecteur.querySelector(".presse-pdf-zoom");
    if (!cadre || !valeur) continue;

    let zoom = 100;
    lecteur.addEventListener("click", event => {
      const bouton = event.target.closest("[data-pdf-zoom]");
      if (!bouton) return;

      zoom = Math.max(50, Math.min(200, zoom + Number(bouton.dataset.pdfZoom)));
      valeur.value = `${zoom} %`;
      const adresse = new URL(cadre.src, location.href);
      adresse.hash = `zoom=${zoom}`;
      cadre.src = adresse.href;
    });
  }

  const rubrique = document.querySelector("#presse");
  const dialogue = document.querySelector(".presse-lecture");
  if (!rubrique || typeof dialogue?.showModal !== "function") return;

  const titre = dialogue.querySelector("h2");
  const zone = dialogue.querySelector(".presse-lecture-page");
  const image = zone.querySelector("img");
  const valeur = dialogue.querySelector("output");
  const reduire = dialogue.querySelector("[data-scan-zoom='-25']");
  const agrandir = dialogue.querySelector("[data-scan-zoom='25']");
  let zoom = 100;

  function reglerZoom(niveau) {
    zoom = Math.max(100, Math.min(400, niveau));
    zone.style.setProperty("--presse-zoom", zoom / 100);
    valeur.value = `${zoom} %`;
    reduire.setAttribute("aria-disabled", String(zoom === 100));
    agrandir.setAttribute("aria-disabled", String(zoom === 400));
  }

  rubrique.addEventListener("click", event => {
    const scan = event.target.closest("a.presse-scan");
    if (!scan || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    const miniature = scan.querySelector("img");
    titre.textContent = miniature.alt || "Article de presse";
    image.alt = titre.textContent;
    image.src = scan.href;
    reglerZoom(100);
    dialogue.showModal();
    zone.scrollTo(0, 0);
  });

  reduire.addEventListener("click", () => reglerZoom(zoom - 25));
  agrandir.addEventListener("click", () => reglerZoom(zoom + 25));
  dialogue.addEventListener("keydown", event => {
    if (event.key === "Escape") event.stopPropagation();
  });
  dialogue.addEventListener("close", () => image.removeAttribute("src"));
  window.addEventListener("hashchange", () => {
    if (dialogue.open && location.hash !== "#presse") dialogue.close();
  });
})();
