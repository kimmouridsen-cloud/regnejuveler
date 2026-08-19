// Sværhedsgrader og generering af regnestykker.
// Sværhedsgrad måles i antal cifre + antal "menter" (carries) i additionen.

export const TIERS = [
    { tier: 1, op: 'add', basePrize: 10, color: 0x7d93c4, digitsA: 2, digitsB: 2, carries: [0],       diameter: 56 },
    { tier: 2, op: 'add', basePrize: 20, color: 0x3ecf8e, digitsA: 2, digitsB: 2, carries: [1, 2],    diameter: 62 },
    { tier: 3, op: 'add', basePrize: 35, color: 0x4aa8ff, digitsA: 3, digitsB: null, carries: [1],    diameter: 70 },
    { tier: 4, op: 'add', basePrize: 50, color: 0xb06cf0, digitsA: 3, digitsB: 3, carries: [2],       diameter: 78 },
    { tier: 5, op: 'add', basePrize: 75, color: 0xffc93c, digitsA: 3, digitsB: 3, carries: [3],       diameter: 88 },
];

// Spawn-vægte pr. tier (skal summe til 1).
const SPAWN_WEIGHTS = [0.15, 0.25, 0.25, 0.22, 0.13];

function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randWithDigits(d) {
    return randInt(Math.pow(10, d - 1), Math.pow(10, d) - 1);
}

export function countCarries(a, b) {
    let carry = 0;
    let count = 0;
    while (a > 0 || b > 0) {
        const sum = (a % 10) + (b % 10) + carry;
        carry = sum >= 10 ? 1 : 0;
        if (carry) count++;
        a = Math.floor(a / 10);
        b = Math.floor(b / 10);
    }
    return count;
}

// Rejection sampling: træk tilfældige tal indtil antallet af menter passer til tier'et.
export function generateProblem(tierDef) {
    for (let i = 0; i < 500; i++) {
        const digitsB = tierDef.digitsB === null ? randInt(2, 3) : tierDef.digitsB;
        const a = randWithDigits(tierDef.digitsA);
        const b = randWithDigits(digitsB);
        if (!tierDef.carries.includes(countCarries(a, b))) continue;
        // Tier 5: kræv også at summen runder 1000.
        if (tierDef.tier === 5 && a + b < 1000) continue;
        const jitter = 1 + (Math.random() * 0.2 - 0.1);
        return {
            a, b,
            answer: a + b,
            tier: tierDef.tier,
            basePrize: Math.max(2, Math.round(tierDef.basePrize * jitter)),
        };
    }
    // Bør aldrig ske, men hav altid en udvej.
    return { a: 25, b: 34, answer: 59, tier: 1, basePrize: tierDef.basePrize };
}

// Vælg tier ud fra vægte. Hvis der ikke er en stor præmie (tier 4/5) på banen,
// tvinges næste spawn til at være en, så der altid er noget at jagte.
export function rollTier(activeTiers) {
    const hasBig = activeTiers.some(t => t >= 4);
    if (!hasBig) {
        return TIERS[Math.random() < 0.6 ? 3 : 4];
    }
    const r = Math.random();
    let acc = 0;
    for (let i = 0; i < TIERS.length; i++) {
        acc += SPAWN_WEIGHTS[i];
        if (r < acc) return TIERS[i];
    }
    return TIERS[TIERS.length - 1];
}

export function newProblem(activeTiers = []) {
    return generateProblem(rollTier(activeTiers));
}
