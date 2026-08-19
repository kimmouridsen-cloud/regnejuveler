import { GEMS } from '../gems.js';
import { renderGemSVG } from '../gemRenderer.js';
import { S } from '../strings.js';
import { state } from '../storage.js';
import { sfx } from '../audio.js';

const el = () => document.getElementById('collection-overlay');
const admireEl = () => document.getElementById('admire');

export function openCollection(onClose) {
    render(onClose);
    el().classList.add('open');
    el().scrollTop = 0;
}

function closeCollection(onClose) {
    el().classList.remove('open');
    el().innerHTML = '';
    admireEl().classList.remove('open');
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
            <div class="ov-title">💎 ${S.collection}</div>
            <div class="ov-balance">${S.ownedCount(ownedCount, GEMS.length)}</div>
        </div>
        <div class="ov-sub">${ownedCount === 0 ? S.emptyCollection : S.collectionSub}</div>
        <div class="gem-grid">${cards}</div>
        <button class="ov-back" data-close="1">‹ ${S.back}</button>
    `;

    overlay.querySelector('[data-close]').onclick = () => closeCollection(onClose);
    overlay.querySelectorAll('[data-admire]').forEach(card => {
        card.onclick = () => {
            const gem = GEMS.find(g => g.id === card.dataset.admire);
            if (gem) openAdmire(gem);
        };
    });
}

function openAdmire(gem) {
    sfx.tap();
    const a = admireEl();
    a.innerHTML = `
        ${renderGemSVG(gem, 320)}
        <div class="gem-name">${gem.name}</div>
        <span class="rarity r-${gem.rarity}">${S.rarities[gem.rarity]}</span>
        <div class="gem-fact">${gem.fact}</div>
        <button class="ov-back" data-close="1">‹ ${S.back}</button>
    `;
    a.classList.add('open');
    a.querySelector('[data-close]').onclick = () => {
        a.classList.remove('open');
        a.innerHTML = '';
    };
}
