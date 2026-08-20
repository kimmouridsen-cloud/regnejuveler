import { S } from '../strings.js';
import { listProfiles, selectProfile, currentProfile } from '../storage.js';
import { sfx } from '../audio.js';

const el = () => document.getElementById('profile-overlay');

// Login-skærm: vælg et eksisterende navn eller skriv et nyt.
// allowCancel: true når man skifter spiller midt i spillet (viser Tilbage-knap).
export function openProfilePicker(onSelected, allowCancel = false) {
    const overlay = el();
    const profiles = listProfiles();

    const rows = profiles.map(p => `
        <button class="profile-btn" data-name="${escapeHtml(p.name)}">
            <span>👤 ${escapeHtml(p.name)}</span>
            <span class="profile-meta">💎 ${p.points} · ${p.gems} ${S.gemsShort}</span>
        </button>`).join('');

    overlay.innerHTML = `
        ${allowCancel ? `<button class="ov-back-top" data-close="1">‹ ${S.back}</button>` : ''}
        <div class="profile-box">
            <div class="profile-title">💎 ${'Regnejuveler'}</div>
            <div class="profile-sub">${S.whoPlays}</div>
            ${rows}
            <div class="name-row">
                <input id="name-input" type="text" maxlength="14" placeholder="${S.yourName}"
                       autocomplete="off" autocapitalize="words" enterkeyhint="go">
                <button class="start-btn" id="name-start">${S.start}</button>
            </div>
            ${allowCancel ? `<button class="ov-back" data-close="1">‹ ${S.back}</button>` : ''}
        </div>
    `;
    overlay.classList.add('open');

    const finish = (name) => {
        if (!selectProfile(name)) return;
        sfx.tap();
        overlay.classList.remove('open');
        overlay.innerHTML = '';
        onSelected(currentProfile());
    };

    overlay.querySelectorAll('[data-name]').forEach(btn => {
        btn.onclick = () => finish(btn.dataset.name);
    });

    const input = overlay.querySelector('#name-input');
    const startNew = () => { if (input.value.trim()) finish(input.value); };
    overlay.querySelector('#name-start').onclick = startNew;
    input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') startNew();
        ev.stopPropagation(); // spillets tastatur-genveje skal ikke reagere her
    });

    overlay.querySelectorAll('[data-close]').forEach(btn => {
        btn.onclick = () => {
            overlay.classList.remove('open');
            overlay.innerHTML = '';
            onSelected(null);
        };
    });
}

function escapeHtml(s) {
    return s.replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
}
