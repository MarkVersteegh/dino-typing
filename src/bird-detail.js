(function () {
    const app = window.MousePracticeApp = window.MousePracticeApp || {};

    const FACT_ROWS = [
        ['length', 'Lengte'],
        ['wingspan', 'Spanwijdte'],
        ['weight', 'Gewicht'],
        ['speed', 'Snelheid'],
        ['habitat', 'Leefgebied'],
        ['food', 'Eten']
    ];

    function escapeHtml(text) {
        return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function createBirdDetail(elements, photosById) {
        let photos = [];

        function showPhoto(index) {
            const photo = photos[index];
            elements.panel.querySelector('.bird-detail-photo').src = photo.src;
            elements.panel.querySelector('.bird-detail-credit').innerHTML =
                `Foto: ${escapeHtml(photo.author)} · ${escapeHtml(photo.license)} · ` +
                `<a href="${escapeHtml(photo.source)}" target="_blank" rel="noopener">Wikimedia Commons</a>`;
            elements.panel.querySelectorAll('.bird-detail-thumb').forEach((thumb, i) => {
                thumb.classList.toggle('active', i === index);
            });
        }

        function galleryHtml(bird) {
            if (!photos.length) return `<div class="bird-detail-emoji">${bird.emoji}</div>`;
            const thumbs = photos.length > 1
                ? `<div class="bird-detail-thumbs">${photos.map((p, i) =>
                    `<button type="button" class="bird-detail-thumb" data-index="${i}"><img src="${escapeHtml(p.src)}" alt=""></button>`).join('')}</div>`
                : '';
            return `
                <figure class="bird-detail-gallery">
                    <img class="bird-detail-photo" alt="Foto van een ${escapeHtml(bird.name.toLowerCase())}">
                    <figcaption class="bird-detail-credit"></figcaption>
                    ${thumbs}
                </figure>`;
        }

        function open(bird) {
            photos = photosById[bird.id] || [];
            const rows = FACT_ROWS
                .filter(([key]) => bird[key])
                .map(([key, label]) => `<dt>${label}</dt><dd>${escapeHtml(bird[key])}</dd>`)
                .join('');
            const wikiUrl = `https://nl.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(bird.latin)}`;
            const bowUrl = `https://birdsoftheworld.org/bow/species/${encodeURIComponent(bird.bow)}/cur/introduction`;

            elements.panel.innerHTML = `
                <div class="bird-detail-header">
                    <span class="bird-detail-header-emoji">${bird.emoji}</span>
                    <div>
                        <h2 id="bird-detail-title">${escapeHtml(bird.name)}</h2>
                        <div class="bird-detail-latin">${escapeHtml(bird.latin)}</div>
                    </div>
                </div>
                <div class="bird-detail-body">
                    ${galleryHtml(bird)}
                    <div class="bird-detail-info">
                        <p class="bird-detail-lead">${escapeHtml(bird.fact)}</p>
                        <dl class="bird-detail-facts">${rows}</dl>
                        <div class="bird-detail-dyk"><strong>Wist je dat?</strong> ${escapeHtml(bird.didYouKnow)}</div>
                        <div class="bird-detail-links">
                            <a href="${wikiUrl}" target="_blank" rel="noopener">Meer op Wikipedia</a>
                            <a href="${bowUrl}" target="_blank" rel="noopener">Birds of the World</a>
                        </div>
                    </div>
                </div>`;

            elements.panel.querySelectorAll('.bird-detail-thumb').forEach(thumb => {
                thumb.addEventListener('click', () => showPhoto(Number(thumb.dataset.index)));
            });
            if (photos.length) showPhoto(0);

            elements.overlay.classList.add('visible');
            elements.overlay.setAttribute('aria-hidden', 'false');
            elements.close.focus();
        }

        function close() {
            elements.overlay.classList.remove('visible');
            elements.overlay.setAttribute('aria-hidden', 'true');
        }

        function isOpen() {
            return elements.overlay.classList.contains('visible');
        }

        elements.close.addEventListener('click', close);
        elements.overlay.addEventListener('click', event => {
            if (event.target === elements.overlay) close();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && isOpen()) close();
        });

        return { open, close, isOpen };
    }

    app.birdDetail = { createBirdDetail };
})();
