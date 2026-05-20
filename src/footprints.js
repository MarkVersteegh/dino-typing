(function () {
    const app = window.MousePracticeApp = window.MousePracticeApp || {};

    const FILES = [
        'fp-teal-claw', 'fp-orange-solid', 'fp-cream',
        'fp-yellow-claw', 'fp-teal-grunge', 'fp-orange-grunge'
    ];

    const BASE = 'data/images/footprints/';
    let outerDiv = null;
    let innerDiv = null;

    function r(min, max) { return min + Math.random() * (max - min); }
    function pick() { return FILES[Math.floor(Math.random() * FILES.length)]; }

    function makeImg(x, y, size, rot, opacity) {
        const img = document.createElement('img');
        img.src = BASE + pick() + '.svg';
        img.alt = '';
        img.draggable = false;
        img.style.cssText =
            'position:absolute' +
            ';left:' + x + '%' +
            ';top:' + y + '%' +
            ';width:' + Math.round(size) + 'px' +
            ';transform:rotate(' + Math.round(rot) + 'deg)' +
            ';opacity:' + opacity.toFixed(2) +
            ';pointer-events:none;user-select:none;';
        return img;
    }

    // Stratified placement: divide space into a cols×rows grid, place one per cell with jitter.
    function scatter(div, cols, rows, x0, y0, x1, y1, sMin, sMax, oMin, oMax) {
        const cw = (x1 - x0) / cols;
        const ch = (y1 - y0) / rows;
        const positions = [];
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                positions.push([
                    x0 + col * cw + r(cw * 0.08, cw * 0.72),
                    y0 + row * ch + r(ch * 0.08, ch * 0.72)
                ]);
            }
        }
        positions.sort(() => Math.random() - 0.5);
        positions.forEach(function ([x, y]) {
            div.appendChild(makeImg(x, y, r(sMin, sMax), r(0, 360), r(oMin, oMax)));
        });
    }

    function build() {
        // Fixed layer behind everything — colored footprints on dark green (4×6 grid)
        outerDiv = document.createElement('div');
        outerDiv.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden;';
        scatter(outerDiv, 4, 6, 0, 0, 93, 93, 100, 200, 0.28, 0.45);
        document.body.insertBefore(outerDiv, document.body.firstChild);

        // Absolute layer inside the container — colored stamp effect (3×3 grid)
        const container = document.querySelector('.container');
        if (container) {
            innerDiv = document.createElement('div');
            innerDiv.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;border-radius:16px;z-index:0;';
            scatter(innerDiv, 3, 3, -5, -5, 88, 88, 150, 280, 0.08, 0.14);
            container.insertBefore(innerDiv, container.firstChild);
        }
    }

    function apply(isDino) {
        if (isDino && !outerDiv) { build(); return; }
        if (outerDiv) outerDiv.style.display = isDino ? '' : 'none';
        if (innerDiv) innerDiv.style.display = isDino ? '' : 'none';
    }

    new MutationObserver(function () {
        apply(document.documentElement.getAttribute('data-theme') === 'dinosaur');
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    apply(document.documentElement.getAttribute('data-theme') === 'dinosaur');

    app.footprints = { apply };
})();
