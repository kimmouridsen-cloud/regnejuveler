import { GEMS } from '../gems.js';
import { renderGemSVG } from '../gemRenderer.js';
import { S } from '../strings.js';
import { state } from '../storage.js';
import { sfx } from '../audio.js';
import { mountGem3D } from './gem3d.js';

const el = () => document.getElementById('collection-overlay');
const admireEl = () => document.getElementById('admire');

let gem3dHandle = null;

function closeAdmire() {
    if (gem3dHandle) { gem3dHandle.dispose(); gem3dHandle = null; }
    admireEl().classList.remove('open');
    admireEl().innerHTML = '';
}

export function openCollection(onClose) {
    render(onClose);
    el().classList.add('open');
    el().scrollTop = 0;
}

function closeCollection(onClose) {
    el().classList.remove('open');
    el().innerHTML = '';
    closeAdmire();
    if (onClose) onClose();
}

function render(onClose) {
    const overlay = el();
    const ownedCount = state.ownedGems.length;

    const cards = GEMS.map(gem => {
        const owned = state.ownedGems.includes(gem.id);
        if (!owned) {
            return `<div class="gem-card locked">
                <div class="mystery">?</div>
                <div class="gem-name">???</div>
                <span class="rarity r-${gem.rarity}">${S.rarities[gem.rarity]}</span>
            </div>`;
        }
        return `<div class="gem-card" data-admire="${gem.id}" style="cursor:pointer">
            ${renderGemSVG(gem, 88)}
            <div class="gem-name">${gem.name}</div>
            <span class="rarity r-${gem.rarity}">${S.rarities[gem.rarity]}</span>
        </div>`;
    }).join('');

    overlay.innerHTML = `
        <div class="ov-header">
            <button class="ov-back-top" data-close="1">‹ ${S.back}</button>
            <div class="ov-title">💎 ${S.collection}</div>
            <div class="ov-balance">${S.ownedCount(ownedCount, GEMS.length)}</div>
        </div>
        <div class="ov-sub">${ownedCount === 0 ? S.emptyCollection : S.collectionSub}</div>
        <div class="gem-grid">${cards}</div>
        <button class="ov-back" data-close="1">‹ ${S.back}</button>
    `;

    overlay.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => closeCollection(onClose); });
    overlay.querySelectorAll('[data-admire]').forEach(card => {
        card.onclick = () => {
            const gem = GEMS.find(g => g.id === card.dataset.admire);
            if (gem) openAdmire(gem);
        };
    });
}

function openAdmire(gem) {
    sfx.gem();
    const a = admireEl();
    // SVG'en vises med det samme; 3D-stenen tager over, når three.js er klar.
    a.innerHTML = `
        <button class="ov-back-top" data-close="1">‹ ${S.back}</button>
        <div class="gem3d">${renderGemSVG(gem, 320)}</div>
        <div class="gem-name">${gem.name}</div>
        <span class="rarity r-${gem.rarity}">${S.rarities[gem.rarity]}</span>
        <div class="gem-fact">${gem.fact}</div>
        <div class="drag-hint">${S.dragToSpin}</div>
        <button class="ov-back" data-close="1">‹ ${S.back}</button>
    `;
    a.classList.add('open');
    const mount = a.querySelector('.gem3d');
    mountGem3D(mount, gem)
        .then(handle => { gem3dHandle = handle; })
        .catch(() => { /* ingen WebGL eller CDN nede: SVG'en bliver stående */ });
    a.querySelectorAll('[data-close]').forEach(b => { b.onclick = closeAdmire; });
}
