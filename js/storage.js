// Spil-tilstand i localStorage med flere spillerprofiler.
// Ingen adgangskoder – bare venlige navne på samme enhed.
const STORE_KEY = 'regnejuveler_profiles';
const LEGACY_KEY = 'regnejuveler_save'; // version 1: én unavngiven spiller

function freshStats() {
    return {
        solved: 0,
        wrong: 0,
        abandoned: 0,
        totalEarned: 0,
        totalSpent: 0,
        bestPrize: 0,
        perTier: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
    };
}

function freshProfileData() {
    return { points: 0, ownedGems: [], stats: freshStats() };
}

function loadStore() {
    try {
        const raw = localStorage.getItem(STORE_KEY);
        if (raw) {
            const s = JSON.parse(raw);
            if (s && s.version === 2 && s.profiles) return s;
        }
    } catch (e) { /* faldes igennem til frisk store */ }

    const store = { version: 2, lastUsed: null, profiles: {} };
    // Migrér et gammelt enkelt-spiller-save til en profil.
    try {
        const old = JSON.parse(localStorage.getItem(LEGACY_KEY));
        if (old && typeof old.points === 'number') {
            store.profiles['Spiller 1'] = {
                points: old.points,
                ownedGems: old.ownedGems || [],
                stats: { ...freshStats(), ...(old.stats || {}) },
            };
            store.lastUsed = 'Spiller 1';
        }
    } catch (e) { /* intet gammelt save */ }
    return store;
}

const store = loadStore();
let activeName = null; // vælges hver session på login-skærmen

// Den aktive profils data. Objektet er stabilt; indholdet skiftes ved profilvalg.
export const state = freshProfileData();

function persist() {
    try {
        localStorage.setItem(STORE_KEY, JSON.stringify(store));
        localStorage.removeItem(LEGACY_KEY);
    } catch (e) {
        // localStorage kan fejle i privat tilstand – spillet kører videre uden lagring.
    }
}

export function currentProfile() {
    return activeName;
}

// Profiler, senest brugte først.
export function listProfiles() {
    return Object.keys(store.profiles)
        .map(name => ({
            name,
            points: store.profiles[name].points,
            gems: (store.profiles[name].ownedGems || []).length,
        }))
        .sort((a, b) => (b.name === store.lastUsed) - (a.name === store.lastUsed));
}

export function selectProfile(rawName) {
    const name = String(rawName).trim().slice(0, 14);
    if (!name) return false;
    if (!store.profiles[name]) store.profiles[name] = freshProfileData();
    activeName = name;
    store.lastUsed = name;
    const p = store.profiles[name];
    state.points = p.points;
    state.ownedGems = p.ownedGems;
    state.stats = { ...freshStats(), ...p.stats };
    persist();
    return true;
}

export function save() {
    if (!activeName) return;
    store.profiles[activeName] = {
        points: state.points,
        ownedGems: state.ownedGems,
        stats: state.stats,
    };
    persist();
}
