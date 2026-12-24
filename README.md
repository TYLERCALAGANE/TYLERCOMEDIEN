# Tyler Calagane

Vitrine artistique de Tyler Calagane. Cette première version présente la direction visuelle du portfolio et prépare ses rubriques. Le portrait, les projets et les crédits seront intégrés après validation. Les profils publics figurent dans la rubrique Contact.

## Aperçu local

Construire la vitrine depuis la racine du dépôt avec Python 3. Installer également FFmpeg et FFprobe pour activer l’encodage vidéo local (sinon les originaux concernés restent téléchargeables). GitHub Actions les prépare automatiquement.

```sh
python3 outils/construire.py
python3 outils/preparer_montage.py
python3 -m http.server 8000 --directory dist
```

Ouvrir http://localhost:8000. La sortie `dist/` est régénérée à chaque construction.

## Préparer une vidéo avant envoi

Dans une fiche, sélectionner une vidéo supérieure à 25 Mo ouvre le montage. Le bouton « Découper ou compresser une vidéo » permet aussi de travailler sur un fichier plus petit. Dans Outils, « Préparer une vidéo » permet de télécharger le MP4 sans créer de fiche. Formats acceptés : MOV, MP4, M4V, AVI, MKV, WebM, OGV. La lecture de l’original dépend du navigateur. En cas d’incompatibilité, les repères et les images fixes permettent la découpe si FFmpeg sait décoder les pistes.

Pour conserver un seul passage, utiliser les deux curseurs, les boutons de marquage pendant la lecture ou saisir les temps (par exemple 00:01:14,5). « Vidéo entière » réinitialise les repères. Créer le MP4, vérifier l’aperçu, puis télécharger ou joindre le résultat. Dans une fiche, terminer la publication habituelle, avec la vignette choisie. Seul l’extrait validé est alors envoyé. Fermer le montage abandonne le travail non joint ou non téléchargé.

Le moteur mono-thread @ffmpeg/core 0.12.10 est préparé à la construction depuis une archive vérifiée (SHA-512), puis servi par le site et chargé à la demande dans un worker. WORKERFS lit l’original par blocs. Le budget dépend de la durée, du son et d’une marge de 5 %. H.264, audio AAC si présent, côté long limité à 1920 px, 30 images/s maximum, débit ajusté jusqu’à trois tentatives. Le résultat est contrôlé en octets et en durée avant utilisation. Pas de garantie pour toute source ou tout téléphone. Préférer un ordinateur pour les longs fichiers ou les vidéos 4K. À durée excessive, raccourcir la sélection.

Vérifications : `node --test outils/test-montage.mjs`, `python3 outils/test_encoder_videos.py`, puis `python3 outils/test_montage_navigateur.py` après construction avec Chrome et FFmpeg installés. Le test Chrome couvre un MP4 vertical avec piste sonore et bloc de remplissage, un AVI de 75 Mo et une source vidéo AVI de 500 Mo sans remplissage, dont on garde 163 images à partir de la 30e seconde.

## Catalogue et publication

`contenu/rubriques.json` définit les rubriques et leurs sous-rubriques. Une fiche par contenu est stockée sous `contenu/fiches/<rubrique>/<identifiant>.json`. Les fichiers publiables sont stockés sous `contenu/medias/`. Le modèle d’une fiche comporte un titre, une date ISO facultative, une description et un crédit facultatifs, une sous-rubrique le cas échéant, et des médias. Chaque média comporte un champ `type` parmi `image`, `video`, `pdf`, `fichier` et `lien`, un champ `source` et un `libelle`. Le champ source pointe vers un fichier relatif à `contenu/medias/` ou, pour le type lien, vers une URL HTTPS.

L’action Pages reconstruit et déploie la vitrine après un changement sur `main`. Les métadonnées de la version de travail excluent la page de l’indexation par les moteurs de recherche.

## Contribution

Le Livre d’Or est affiché après Contact. Le visiteur remplit le formulaire sur le site, avec une note facultative de 1 à 5 étoiles ; le bouton prépare un message dans sa messagerie à l’adresse de contact publique validée, sans l’envoyer automatiquement. Tyler ou Cédric lit la proposition et la publie seulement après validation, depuis l’Espace Tyler : nom ou signature et message sont obligatoires, date et étoiles facultatives, sans média. Cinq témoignages transmis depuis l’ancien site sont conservés dans `contenu/fiches/livre-d-or/`, avec les étoiles visibles dans la capture et sans date reconstituée. GitHub Pages étant un hébergement statique, le formulaire ne stocke aucune proposition en attente et nécessite une messagerie configurée sur l’appareil du visiteur. La rubrique Coulisses a été retirée ; elle ne contenait aucune fiche au moment du retrait.

Pour une vidéo MP4 ou WebM, un panneau « Vignette de la vidéo » permet de saisir les minutes et secondes du moment à capturer, ou de parcourir la vidéo puis de cliquer sur « Utiliser l’image affichée ». L’aperçu montre l’image choisie avant publication. Cela fonctionne aussi en modifiant une vidéo existante sans la renvoyer. La capture JPEG est stockée avec la vidéo dans le même commit ; ses champs `vignette` (source de l’image) et `vignette_secondes` (repère dans la vidéo) sont enregistrés dans le média. Le lecteur public utilise cette image comme `poster` et démarre depuis le début. Les anciennes vidéos sans vignette restent compatibles. Les liens externes conservent la présentation de leur plateforme.

L’espace `contribuer/` permet à Tyler et à Cédric d’ajouter, remplacer, déplacer dans une autre rubrique ou retirer une fiche. Les deux utilisent le même code. Choisir la rubrique, puis une sous-rubrique si elle existe, saisir le titre et, si souhaité, une description, un crédit et une date. Joindre un fichier ou un lien HTTPS, cocher l’autorisation de diffusion et publier. Le formulaire enregistre la fiche et ses médias dans un seul commit, puis vérifie la mise en ligne à partir du catalogue.

Les formats affichables directement sont JPEG/JPG, PNG, WebP, MP4 et WebM. Les PDF sont liés. Les fichiers RAW DNG, CR2, CR3, NEF, ARW, RAF, ORF et RW2, les photos HEIC/HEIF sont proposés au téléchargement. Les vidéos MOV, M4V, OGV, AVI et MKV sont converties automatiquement en MP4 à la construction du site. L’encodeur FFmpeg copie les pistes compatibles sans réencodage lorsque possible ; sinon il encode en H.264/AAC et prépare une vignette. Les originaux et leurs fiches ne sont pas modifiés ; une copie de lecture de 25 Mo au maximum est générée dans `dist/videos-encodees/`. En cas d’échec, l’original reste téléchargeable, sans bloquer la publication. Les copies sont mises en cache pour éviter de les recalculer à chaque publication. Une fois la vidéo publiée, sa vignette est modifiable dans l’Espace Tyler comme celle d’un MP4 natif. Un RAW peut être accompagné d’un aperçu JPEG, PNG ou WebP pour que la photo soit visible dans le portfolio. Chaque vidéo envoyée est limitée à 25 Mo (25 000 000 octets), les autres fichiers à 25 Mio. Un lien HTTPS reste possible pour une vidéo hébergée ailleurs. Un fichier RAW sans aperçu ne donne qu’un lien de téléchargement.

Les liens TikTok, Instagram, YouTube, Vimeo et les autres liens HTTPS autorisés peuvent remplacer l’envoi d’une vidéo. `contenu/profils.json` contient les profils publics et l’email de contact validés pour affichage dans Contact. L’email devient également public dans le code HTML et l’historique du dépôt. Les QR codes Instagram et TikTok sont régénérés depuis ces URL à chaque construction, afin de rester cohérents avec les liens affichés.

Le QR code du site pointe directement vers `https://tylercalagane.github.io/TYLERCOMEDIEN/`, sans redirection par un fournisseur de QR. Il est affiché dans Contact. Les fichiers PNG et SVG sont dans `site/assets/` et téléchargeables dans la rubrique Outils de l’Espace Tyler. Il reste utilisable tant que cette adresse et le site existent. Pour régénérer le QR du site, ou créer ensuite ceux des profils sociaux, exécuter `python3 outils/generer_qr.py URL_HTTPS site/assets/NOM`; la bibliothèque de Project Nayuki est incluse dans `outils/vendor/qrcodegen.py` avec sa licence MIT.

Le propriétaire GitHub active l’accès une fois sur `contribuer/activation.html` avec un jeton à permissions fines pour l’organisation `TYLERCALAGANE`, le seul dépôt `TYLERCOMEDIEN` et les droits `Contents: Read and write`. La page génère un code aléatoire et chiffre le jeton dans le navigateur. Seul le fichier chiffré `contenu/acces-edition.json` est enregistré dans le dépôt. Au déverrouillage, le navigateur conserve le jeton en mémoire jusqu’à la déconnexion ou la fermeture de la page, et l’utilise pour s’authentifier auprès de GitHub.

Pour renouveler l’accès, utiliser un nouveau jeton sur la même page, saisir le code d’accès actuel pour le conserver, puis révoquer l’ancien jeton dans GitHub. Si le code a été perdu, laisser son champ vide pour en créer un nouveau.
