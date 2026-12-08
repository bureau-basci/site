/* ==========================================================
   PAGE PROJETS : défilement des images au clic
   image 1 → image 2 → … → dernière image → texte → image 1
   ========================================================== */
document.addEventListener('DOMContentLoaded', () => {

    const mobile = window.matchMedia('(max-width: 700px)');
    const projets = [];

    // Précharge une image et attend qu'elle soit prête à s'afficher
    const cache = {};
    function precharger(src) {
        if (!cache[src]) {
            const im = new Image();
            im.src = src;
            cache[src] = (im.decode ? im.decode() : Promise.resolve())
                .catch(() => {})
                .then(() => im);
        }
        return cache[src];
    }

    document.querySelectorAll('.grid-item').forEach(item => {
        const imagesString = item.getAttribute('data-images');
        if (!imagesString) return;

        const images = imagesString.split(',').map(src => src.trim()).filter(Boolean);
        let currentIndex = 0;
        let enCours = false;

        const detailsBlock = item.querySelector('.project-details');
        const imgTag = item.querySelector('img');

        // Le chevauchement desktop n'est autorisé que si le projet a
        // 'overflow-effect' ou 'overflow-hauteur' dans le HTML d'origine
        const isOverflowEligible = item.classList.contains('overflow-effect') || item.classList.contains('overflow-hauteur');

        // Débordement d'images précises (ordinateur) : data-debord="5" ou "2,5"
        // = numéros des images qui débordent ; data-debord-taille="150" = largeur
        // de l'image en % de la case (défaut 150)
        const debordImages = (item.getAttribute('data-debord') || '')
            .split(',').map(n => parseInt(n, 10)).filter(Boolean);
        const debordTaille = item.getAttribute('data-debord-taille');
        if (debordTaille) item.style.setProperty('--debord-taille', debordTaille + '%');

        const wrapper = document.createElement('div');
        wrapper.className = 'image-wrapper';
        imgTag.parentNode.insertBefore(wrapper, imgTag);
        wrapper.appendChild(imgTag);

        // La case garde toujours le format de la 1re image
        function lockRatio() {
            if (imgTag.naturalWidth && imgTag.naturalHeight && !wrapper.style.aspectRatio) {
                wrapper.style.aspectRatio = `${imgTag.naturalWidth} / ${imgTag.naturalHeight}`;
                wrapper.dataset.ratio = wrapper.style.aspectRatio;
            }
        }
        if (imgTag.complete) lockRatio();
        else imgTag.addEventListener('load', lockRatio, { once: true });

        const PROPS = ['position', 'width', 'height', 'left', 'top', 'transform', 'max-width', 'max-height'];
        function effacerPlacement() {
            PROPS.forEach(p => imgTag.style.removeProperty(p));
            item.classList.remove('mobile-deborde');
        }

        /* MOBILE : l'image est centrée dans sa case, sans jamais être
           déformée. Si le projet a --deborde: 1, une image plus large
           que la case peut s'étendre jusqu'à la largeur de l'écran. */
        function placer() {
            if (!mobile.matches) { effacerPlacement(); return; }
            const W = wrapper.clientWidth, H = wrapper.clientHeight;
            const iw = imgTag.naturalWidth, ih = imgTag.naturalHeight;
            if (!W || !H || !iw || !ih) return;

            const ratio = iw / ih;
            const ecran = document.documentElement.clientWidth;
            const deborde = getComputedStyle(item).getPropertyValue('--deborde').trim() === '1';
            const largeurMax = deborde ? ecran : W;

            let w = Math.min(largeurMax, H * ratio);
            let h = w / ratio;

            // Image réglée pour déborder (data-debord, comme sur ordinateur) :
            // elle prend data-debord-taille % de la largeur de la case (150 par défaut),
            // sans dépasser la largeur de l'écran, et grandit autour du centre de la case
            if (item.classList.contains('debord-image')) {
                const taille = parseFloat(debordTaille || 150) / 100;
                w = Math.min(ecran, W * taille);
                h = w / ratio;
            }

            // centrée sur la case… mais sans sortir de l'écran
            const caseGauche = wrapper.getBoundingClientRect().left;
            let gauche = caseGauche + (W - w) / 2;
            gauche = Math.max(0, Math.min(gauche, ecran - w));

            const set = (p, v) => imgTag.style.setProperty(p, v, 'important');
            set('position', 'absolute');
            set('width', w + 'px');
            set('height', h + 'px');
            set('left', (gauche - caseGauche) + 'px');
            set('top', ((H - h) / 2) + 'px');
            set('transform', 'none');
            set('max-width', 'none');
            set('max-height', 'none');
            item.classList.toggle('mobile-deborde', w > W + 1 || h > H + 1);
        }

        /* MOBILE : place le texte du projet pour qu'il ne soit jamais coupé.
           - largeur : au moins 60 % de l'écran (ou la case si elle est plus large),
             en restant dans l'écran ;
           - centré sur la case, mais décalé si besoin pour ne pas sortir de l'écran ;
           - si le texte est plus haut que la case, la case s'agrandit
             le temps de lire le texte (seul ce projet bouge). */
        const ratioOrigine = () => wrapper.dataset.ratio || '';
        const TXT = ['position', 'top', 'left', 'width', 'transform', 'max-width', 'margin'];
        function effacerTexte() {
            if (detailsBlock) TXT.forEach(p => detailsBlock.style.removeProperty(p));
            wrapper.style.removeProperty('height');
            if (ratioOrigine()) wrapper.style.aspectRatio = ratioOrigine();
        }
        function placerTexte() {
            if (!detailsBlock) return;
            effacerTexte();
            if (!mobile.matches || !item.classList.contains('show-text')) return;
            const ecran = document.documentElement.clientWidth;
            const marge = ecran * 0.05;                       // 5 % d'écran de chaque côté
            const ecart = 12;                                 // distance minimale avec un projet voisin
            const W = wrapper.clientWidth, H = wrapper.clientHeight;
            const rc = wrapper.getBoundingClientRect();
            const set = (p, v) => detailsBlock.style.setProperty(p, v, 'important');

            // espace libre à gauche et à droite : jusqu'au bord de l'écran,
            // ou jusqu'au projet voisin s'il y en a un à la même hauteur
            function espaceLibre(hauteur) {
                let gMin = marge, dMax = ecran - marge;
                document.querySelectorAll('.grid-container > .grid-item').forEach(autre => {
                    if (autre === item) return;
                    const r = autre.getBoundingClientRect();
                    if (r.bottom <= rc.top || r.top >= rc.top + hauteur) return;   // pas à la même hauteur
                    if (r.left >= rc.right - 1) dMax = Math.min(dMax, r.left - ecart);
                    else if (r.right <= rc.left + 1) gMin = Math.max(gMin, r.right + ecart);
                });
                return [gMin, dMax];
            }

            function poser(hauteur) {
                const [gMin, dMax] = espaceLibre(hauteur);
                const w = Math.min(dMax - gMin, Math.max(W, ecran * 0.6));
                let gauche = rc.left + (W - w) / 2;
                gauche = Math.max(gMin, Math.min(gauche, dMax - w));
                set('position', 'absolute');
                set('transform', 'none');
                set('max-width', 'none');
                set('margin', '0');
                set('width', w + 'px');
                set('left', (gauche - rc.left) + 'px');
                return detailsBlock.offsetHeight;
            }

            let h = poser(H);
            if (h > H) h = poser(h);                          // le texte dépasse : on revérifie les voisins plus bas
            if (h > H) {
                wrapper.style.aspectRatio = 'auto';
                wrapper.style.height = h + 'px';
                set('top', '0px');
            } else {
                set('top', ((H - h) / 2) + 'px');
            }
        }

        function afficherImage(index) {
            item.classList.remove('show-text');
            effacerTexte();
            imgTag.style.setProperty('transition', 'none', 'important');
            imgTag.style.opacity = '0';
            imgTag.src = images[index];
            if (isOverflowEligible && index > 0) item.classList.add('overflow-effect');
            else item.classList.remove('overflow-effect');
            item.classList.toggle('debord-image', debordImages.includes(index + 1));
            placer();
            void imgTag.offsetWidth;                       // relance le fondu
            imgTag.style.setProperty('transition', 'opacity 0.3s ease', 'important');
            imgTag.style.opacity = '1';
        }

        item.addEventListener('click', () => {
            const totalSteps = detailsBlock ? images.length + 1 : images.length;
            if (totalSteps <= 1 || enCours) return;

            const suivant = (currentIndex + 1) % totalSteps;

            // Dernière étape : le texte
            if (detailsBlock && suivant === images.length) {
                currentIndex = suivant;
                item.classList.add('show-text');
                item.classList.remove('overflow-effect', 'mobile-deborde', 'debord-image');
                placerTexte();
                precharger(images[0]);
                return;
            }

            // Image suivante : on attend qu'elle soit chargée avant de l'afficher
            enCours = true;
            item.style.cursor = 'progress';
            precharger(images[suivant]).then(() => {
                currentIndex = suivant;
                afficherImage(suivant);
                enCours = false;
                item.style.cursor = '';
                // on prépare déjà l'image d'après
                if (suivant + 1 < images.length) precharger(images[suivant + 1]);
            });
        });

        imgTag.addEventListener('load', placer);
        projets.push({ item, images, placer: () => { placer(); placerTexte(); } });
    });

    // Recalcule les positions quand l'écran change de taille
    let t;
    window.addEventListener('resize', () => {
        clearTimeout(t);
        t = setTimeout(() => projets.forEach(p => p.placer()), 100);
    });
    mobile.addEventListener && mobile.addEventListener('change', () => projets.forEach(p => p.placer()));

    // Une fois la page chargée, on précharge la 2e image de chaque projet
    window.addEventListener('load', () => {
        projets.forEach(p => { if (p.images[1]) precharger(p.images[1]); });
    });
});

/* ---------- Page bureau : photo en défilement au clic ---------- */
document.addEventListener('DOMContentLoaded', () => {
    const photo = document.querySelector('.bureau-photo');
    if (!photo) return;

    const imagesString = photo.getAttribute('data-images');
    if (!imagesString) return;

    const images = imagesString.split(',').map(src => src.trim());
    if (images.length <= 1) return;

    const img = photo.querySelector('img');
    let currentIndex = 0;

    // Verrouille le cadre sur le format de la première photo
    // pour que le texte en dessous ne bouge pas quand on change d'image
    function lockRatio() {
        if (img.naturalWidth && img.naturalHeight) {
            photo.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`;
        }
    }
    if (img.complete) {
        lockRatio();
    } else {
        img.addEventListener('load', lockRatio, { once: true });
    }

    photo.addEventListener('click', () => {
        currentIndex = (currentIndex + 1) % images.length;
        img.src = images[currentIndex];
    });
});
/* ---------- Page index : survol et clic sur la liste des projets ---------- */
document.addEventListener('DOMContentLoaded', () => {
    const lignes = document.querySelectorAll('.liste-projets tbody tr');
    if (!lignes.length) return;
    const apercu = document.querySelector('.liste-apercu');

    lignes.forEach(tr => {
        // texte complet au survol d'une case coupée par « … »
        tr.querySelectorAll('td').forEach(td => { td.title = td.textContent.trim(); });

        const src = tr.getAttribute('data-image');
        if (src) { const im = new Image(); im.src = src; }   // préchargement

        tr.addEventListener('mouseenter', () => {
            if (!apercu || !src) return;
            apercu.src = src;
            apercu.classList.add('visible');
        });
        tr.addEventListener('mouseleave', () => {
            if (apercu) apercu.classList.remove('visible');
        });
        tr.addEventListener('click', () => {
            const lien = tr.getAttribute('data-lien');
            if (lien) window.location.href = lien;
        });
    });
});

/* ---------- Page d'accueil : arrivée sur un projet depuis l'index ---------- */
// Les images changent la hauteur de la page en se chargeant :
// une fois tout chargé, on se replace sur le projet demandé.
window.addEventListener('load', () => {
    if (!location.hash) return;
    const cible = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (cible && cible.classList.contains('grid-item')) {
        cible.scrollIntoView({ block: 'start' });
    }
});
