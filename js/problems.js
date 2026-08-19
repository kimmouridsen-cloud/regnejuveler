// Sværhedsgrader og generering af regnestykker.
// Et stykke kan have to eller tre tal. Sværhedsgraden måles i antal cifre
// + antal "menter" (carries) i additionen.
//
// digits: cifre pr. tal (null = tilfældigt 2 eller 3).
// carryOk: krav til antal menter. minSum: evt. krav til summen.

export const TIERS = [
    { tier: 1, basePrize: 10,  color: 0x7d93c4, digits: [2, 2],    carryOk: c => c === 0, diameter: 56 },
    { tier: 2, basePrize: 20,  color: 0x3ecf8e, digits: [2, 2],    carryOk: c => c >= 1,  diameter: 62 },
    { tier: 3, basePrize: 35,  color: 0x4aa8ff, digits: [3, null], carryOk: c => c === 1, diameter: 70 },
    { tier: 4, basePrize: 50,  color: 0xb06cf0, digits: [3, 3],    carryOk: c => c === 2, diameter: 78 },
    { tier: 5, basePrize: 75,  color: 0xffc93c, digits: [3, 3],    carryOk: c => c === 3, minSum: 1000, diameter: 86 },
    { tier: 6, basePrize: 60,  color: 0x2dd4bf, digits: [2, 2, 2], carryOk: c => c >= 1,  diameter: 80 },
    { tier: 7, basePrize: 100, color: 0xff6b81, digits: [3, 3, 3], carryOk: c => c >= 2,  diameter: 94 },
];

// Spawn-vægte pr. tier (skal summe til 1).
const SPAWN_WEIGHTS = [0.12, 0.20, 0.20, 0.17, 0.11, 0.12, 0.08];

function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randWithDigits(d) {
    return randInt(Math.pow(10, d - 1), Math.pow(10, d) - 1);
}

// Antal søjler der giver mente, når alle tallene lægges sammen.
export function countCarries(nums) {
    let rest = [...nums];
    let carry = 0;
    let count = 0;
    while (rest.some(n => n > 0)) {
        const sum = rest.reduce((s, n) => s + (n % 10), carry);
        carry = Math.floor(sum / 10);
        if (carry > 0) count++;
        rest = rest.map(n => Math.floor(n / 10));
    }
    return count;
}

// Rejection sampling: træk tilfældige tal indtil menterne passer til tier'et.
export function generateProblem(tierDef) {
    for (let i = 0; i < 500; i++) {
        const operands = tierDef.digits.map(d => randWithDigits(d === null ? randInt(2, 3) : d));
        if (!tierDef.carryOk(countCarries(operands))) continue;
        const answer = operands.reduce((s, n) => s + n, 0);
        if (tierDef.minSum && answer < tierDef.minSum) continue;
        const jitter = 1 + (Math.random() * 0.2 - 0.1);
        return {
            operands,
            answer,
            tier: tierDef.tier,
            basePrize: Math.max(2, Math.round(tierDef.basePrize * jitter)),
        };
    }
    // Bør aldrig ske, men hav altid en udvej.
    return { operands: [25, 34], answer: 59, tier: 1, basePrize: TIERS[0].basePrize };
}

// Vælg tier ud fra vægte. Hvis der ikke er en stor præmie (50+) på banen,
// tvinges næste spawn til at være en, så der altid er noget at jagte.
export function rollTier(activeTiers) {
    const bigTiers = TIERS.filter(t => t.basePrize >= 50);
    const hasBig = activeTiers.some(tn => TIERS[tn - 1].basePrize >= 50);
    if (!hasBig) {
        return bigTiers[randInt(0, bigTiers.length - 1)];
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
