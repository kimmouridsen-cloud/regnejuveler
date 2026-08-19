// Versioneret spil-tilstand i localStorage.
const KEY = 'regnejuveler_save';

function freshState() {
    return {
        version: 1,
        points: 0,
        ownedGems: [],
        stats: {
            solved: 0,
            wrong: 0,
            abandoned: 0,
            totalEarned: 0,
            totalSpent: 0,
            bestPrize: 0,
            perTier: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
        },
    };
}

function migrate(data) {
    // version 1 er nyeste; fremtidige migreringer tilføjes her.
    if (!data || typeof data !== 'object' || typeof data.version !== 'number') {
        return freshState();
    }
    return data;
}

export function loadState() {
    try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return freshState();
        return migrate(JSON.parse(raw));
    } catch (e) {
        return freshState();
    }
}

// Én delt tilstand for hele spillet.
export const state = loadState();

export function save() {
    try {
        localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
        // localStorage kan fejle i privat tilstand – spillet kører videre uden lagring.
    }
}
