// Procedural SVG-rendering af facetslebne ædelsten.
// Hver slibning ("cut") er en omrids-polygon i 0-100-koordinater.
// Facetterne dannes generisk: en "tavle" (omridset skaleret ind mod midten)
// plus to trekanter pr. kant – det giver det klassiske facet-look for alle former.

const CUTS = {
    brilliant: regularPolygon(8, 47, 22.5),
    oval:      scalePoints(regularPolygon(10, 47, 18), 0.76, 1.0),
    emerald:   [[30, 8], [70, 8], [88, 26], [88, 74], [70, 92], [30, 92], [12, 74], [12, 26]],
    pear:      [[50, 4], [68, 26], [78, 52], [72, 76], [50, 92], [28, 76], [22, 52], [32, 26]],
    cushion:   [[32, 10], [68, 10], [90, 32], [90, 68], [68, 90], [32, 90], [10, 68], [10, 32]],
    marquise:  [[50, 4], [72, 30], [78, 50], [72, 70], [50, 96], [28, 70], [22, 50], [28, 30]],
};

const FACET_SHIFTS = [-14, 8, -6, 14, -10, 4, 12, -4, -12, 6];

function regularPolygon(n, r, rotDeg) {
    const pts = [];
    for (let i = 0; i < n; i++) {
        const a = ((360 / n) * i + rotDeg) * Math.PI / 180;
        pts.push([50 + r * Math.cos(a), 50 + r * Math.sin(a)]);
    }
    return pts;
}

function scalePoints(pts, sx, sy) {
    return pts.map(([x, y]) => [50 + (x - 50) * sx, 50 + (y - 50) * sy]);
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

function hsl(h, s, l) {
    return `hsl(${Math.round(h)}, ${Math.round(clamp(s, 0, 100))}%, ${Math.round(clamp(l, 0, 100))}%)`;
}

function centroid(pts) {
    let x = 0, y = 0;
    for (const [px, py] of pts) { x += px; y += py; }
    return [x / pts.length, y / pts.length];
}

// Farve for facet nr. j. t = facettens vandrette position (0-1) bruges til gradient-sten.
function facetFill(color, j, t, isTable) {
    const shift = isTable ? 16 : FACET_SHIFTS[j % FACET_SHIFTS.length];
    if (color.opal) {
        const dark = color.opal === 'dark';
        const h = (j * 47 + 20) % 360;
        return hsl(h, dark ? 70 : 65, (dark ? 42 : 80) + shift / 2);
    }
    if (color.gradient) {
        const [c1, c2] = color.gradient;
        return hsl(c1.h + (c2.h - c1.h) * t, c1.s + (c2.s - c1.s) * t, c1.l + (c2.l - c1.l) * t + shift);
    }
    return hsl(color.h, color.s, color.l + shift);
}

function poly(pts, fill, extra = '') {
    const d = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    return `<polygon points="${d}" fill="${fill}" stroke="rgba(255,255,255,0.28)" stroke-width="0.6" ${extra}/>`;
}

function sparkleStar(x, y, r, delay) {
    const d = `M ${x} ${y - r} Q ${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q ${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q ${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q ${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z`;
    return `<path class="sparkle" d="${d}" fill="white" style="animation-delay:${delay}s"/>`;
}

export function renderGemSVG(gem, size = 88) {
    const outline = CUTS[gem.cut] || CUTS.brilliant;
    const n = outline.length;
    const table = scalePoints(outline, 0.45, 0.45);

    // Byg facetter: to trekanter pr. kant + tavlen i midten.
    const facets = [];
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        facets.push([outline[i], outline[j], table[i]]);
        facets.push([outline[j], table[j], table[i]]);
    }

    let body = '';
    facets.forEach((f, idx) => {
        const [cx] = centroid(f);
        body += poly(f, facetFill(gem.color, idx, cx / 100, false));
    });
    const [tcx] = centroid(table);
    body += poly(table, facetFill(gem.color, 0, tcx / 100, true));

    // Omrids + blankt højlys + glimt.
    const outlineD = outline.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const gid = `hl-${gem.id}`;
    return `<svg class="gem-svg" viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${gem.name}">
        <defs>
            <radialGradient id="${gid}" cx="0.38" cy="0.30" r="0.55">
                <stop offset="0%" stop-color="white" stop-opacity="0.65"/>
                <stop offset="45%" stop-color="white" stop-opacity="0.12"/>
                <stop offset="100%" stop-color="white" stop-opacity="0"/>
            </radialGradient>
        </defs>
        ${body}
        <polygon points="${outlineD}" fill="url(#${gid})" stroke="rgba(255,255,255,0.5)" stroke-width="1.2"/>
        ${sparkleStar(34, 28, 7, 0)}
        ${sparkleStar(63, 55, 5, 0.8)}
        ${sparkleStar(45, 72, 4, 1.5)}
    </svg>`;
}
