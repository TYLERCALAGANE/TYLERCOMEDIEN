(() => {
  const form = document.querySelector("#proposer-message");
  if (!form) return;
  const statut = form.querySelector(".livre-statut");
  form.addEventListener("submit", event => {
    event.preventDefault();
    const signature = form.elements.signature.value.trim();
    const message = form.elements.message.value.trim();
    const etoiles = form.querySelector('input[name="etoiles"]:checked')?.value;
    if (!signature || !message || !form.elements.accord.checked) {
      statut.textContent = "Renseigne ton nom, ton message et ton accord de publication.";
      return;
    }
    const sujet = "Proposition pour le Livre d’Or de Tyler Calagane";
    const corps = `Signature : ${signature}\n\nMessage :\n${message}${etoiles && etoiles !== "0" ? `\n\nNote : ${etoiles}/5 étoiles` : ""}\n\nAccord de publication après validation : oui`;
    const adresse = `mailto:${form.dataset.destinataire}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps)}`;
    statut.textContent = "Ton message est prêt. Envoie-le depuis la fenêtre de messagerie qui s’ouvre. Il sera publié uniquement après validation.";
    window.location.href = adresse;
  });
})();
