import { GEMS } from '../gems.js';
import { renderGemSVG } from '../gemRenderer.js';
import { S } from '../strings.js';
import { state, save } from '../storage.js';
import { sfx } from '../audio.js';

const el = () => document.getElementById('shop-overlay');

export function openShop(onClose) {
    render(onClose);
    el().classList.add('open');
    el().scrollTop = 0;
}

function closeShop(onClose) {
    el().classList.remove('open');
    el().innerHTML = '';
    if (onClose) onClose();
}

function render(onClose) {
    const overlay = el();
    const sorted = [...GEMS].sort((a, b) => a.price - b.price);

    const cards = sorted.map(gem => {
        const owned = state.ownedGems.includes(gem.id);
        const affordable = state.points >= gem.price;
        let btn;
        if (owned) {
            btn = `<button class="buy-btn owned" disabled>${S.bought}</button>`;
        } else if (affordable) {
            btn = `<button class="buy-btn" data-buy="${gem.id}">${S.buy} · ${gem.price} 💎</button>`;
        } else {
            btn = `<button class="buy-btn" disabled>${S.saveUp} ${gem.price} 💎</button>`;
        }
        return `<div class="gem-card${owned || affordable ? '' : ' locked'}">
            ${renderGemSVG(gem, 88)}
            <div class="gem-name">${gem.name}</div>
            <span class="rarity r-${gem.rarity}">${S.rarities[gem.rarity]}</span>
            <div class="gem-fact">${gem.fact}</div>
            ${btn}
        </div>`;
    }).join('');

    overlay.innerHTML = `
        <div class="ov-header">
            <button class="ov-back-top" data-close="1">‹ ${S.back}</button>
            <div class="ov-title">🛒 ${S.shop}</div>
            <div class="ov-balance">💎 ${state.points} ${S.points}</div>
        </div>
        <div class="ov-sub">${S.shopSub}</div>
        <div class="gem-grid">${cards}</div>
        <button class="ov-back" data-close="1">‹ ${S.back}</button>
    `;

    overlay.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => closeShop(onClose); });
    overlay.querySelectorAll('[data-buy]').forEach(btn => {
        btn.onclick = () => {
            const gem = GEMS.find(g => g.id === btn.dataset.buy);
            if (!gem || state.ownedGems.includes(gem.id) || state.points < gem.price) return;
            state.points -= gem.price;
            state.ownedGems.push(gem.id);
            state.stats.totalSpent += gem.price;
            save();
            sfx.buy();
            const scroll = el().scrollTop;
            render(onClose);
            el().scrollTop = scroll;
        };
    });
}
