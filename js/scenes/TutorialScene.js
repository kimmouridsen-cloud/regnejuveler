import { S } from '../strings.js';
import { makeButton, ensureSparkTexture } from '../uiHelpers.js';
import { sfx } from '../audio.js';

// Interaktiv gennemgang af opstilling ("table"-formen) med fokus på menter.
// Hvert eksempel køres som en række små skridt: læs, tryk på boksen, tast tallet.

const COL_NAMES = ['enerne', 'tierne', 'hundrederne', 'tusinderne'];

const EXAMPLES = [
    {
        operands: [23, 45],
        guided: true,
        intro: 'Når tallene er store, kan man "stille op": Skriv tallene under hinanden, så enere står over enere og tiere over tiere.\n\nVi prøver med 23 + 45. Man starter altid fra højre – med enerne!',
    },
    {
        operands: [47, 25],
        guided: true,
        intro: 'Flot! Nu kommer det vigtigste trick: MENTEN. 🧠\n\nVi regner 47 + 25. Se hvad der sker, når enerne bliver mere end 9...',
    },
    {
        operands: [85, 61],
        guided: true,
        intro: 'Nu regner vi 85 + 61. Denne gang er det tierne, der løber over – og så bruger vi den tomme boks til venstre!',
    },
    {
        operands: [367, 458],
        guided: true,
        intro: 'Nu et stort et: 367 + 458. Tre cifre – og hele to menter! Du kan godt. 💪',
    },
    {
        operands: [276, 358],
        guided: false,
        intro: 'Sidste eksempel: 276 + 358. Nu prøver du selv – jeg hjælper kun, hvis du har brug for det. 🌟',
    },
];

function buildSteps(example) {
    const ops = example.operands.map(String);
    const nCols = Math.max(...ops.map(s => s.length)) + 1;
    const steps = [{ type: 'info', text: example.intro }];
    let carry = 0;

    for (let p = 0; p < nCols; p++) {
        const digits = ops.map(s => s[s.length - 1 - p]).filter(d => d !== undefined).map(Number);
        if (!digits.length && !carry) break;
        const parts = carry ? [carry, ...digits] : digits;
        const sum = parts.reduce((a, b) => a + b, 0);
        const ansDigit = sum % 10;
        const carryOut = Math.floor(sum / 10);
        const colName = COL_NAMES[p] || 'næste kolonne';
        const sumText = `${parts.join(' + ')} = ${sum}`;

        let text;
        if (!digits.length) {
            text = `Der er ikke flere tal at lægge sammen – menten flytter bare ned i svaret. Tryk på ${ansDigit}.`;
        } else if (carryOut) {
            text = `${carry ? 'Husk menten: ' : `Læg ${colName} sammen: `}${sumText}. Der kan kun stå ét ciffer i boksen, så vi skriver ${ansDigit}. Tryk på ${ansDigit}.`;
        } else {
            text = `${carry ? 'Husk menten: ' : `Læg ${colName} sammen: `}${sumText}. Tryk på ${ansDigit}.`;
        }
        steps.push({
            type: 'digit', kind: 'ans', p, digit: ansDigit,
            text: example.guided ? text : `Hvad skal der stå i boksen ved ${colName}?`,
            hint: text,
        });

        if (carryOut) {
            const nextName = COL_NAMES[p + 1] || 'næste kolonne';
            const tapText = `${sum} er ti eller mere, så vi har en mente! Tryk på den lille boks over ${nextName}.`;
            steps.push({
                type: 'tap', p: p + 1,
                text: example.guided ? tapText : 'Der er en mente! Tryk på den lille boks, hvor den skal stå.',
                hint: tapText,
            });
            steps.push({
                type: 'digit', kind: 'carry', p: p + 1, digit: carryOut,
                text: example.guided ? `Skriv menten: tryk på ${carryOut}.` : 'Skriv menten.',
                hint: `Menten er ${carryOut}. Tryk på ${carryOut}.`,
            });
        }
        carry = carryOut;
    }

    const answer = example.operands.reduce((a, b) => a + b, 0);
    steps.push({
        type: 'info',
        celebrate: true,
        text: `Sådan! ${example.operands.join(' + ')} = ${answer} 🎉`,
    });
    return steps;
}

export class TutorialScene extends Phaser.Scene {
    constructor() { super('Tutorial'); }

    create() {
        ensureSparkTexture(this);
        const { width: w, height: h } = this.scale;
        this.add.rectangle(w / 2, h / 2, w * 2, h * 2, 0x0a0e1f, 1);

        makeButton(this, 56, 40, 92, 42, `‹ ${S.back}`, () => this.scene.start('Menu'), { fontSize: 15 });
        this.progressText = this.add.text(w - 16, 40, '', {
            fontFamily: 'Arial, sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#9aa3c7',
        }).setOrigin(1, 0.5);

        // Fortælleboksen øverst.
        const boxW = w - 28;
        this.narrBox = this.add.graphics();
        this.narrBox.fillStyle(0x1c2340, 1);
        this.narrBox.fillRoundedRect(w / 2 - boxW / 2, 72, boxW, 118, 14);
        this.narrBox.lineStyle(1.5, 0xffd75e, 0.5);
        this.narrBox.strokeRoundedRect(w / 2 - boxW / 2, 72, boxW, 118, 14);
        this.narrText = this.add.text(w / 2, 72 + 59, '', {
            fontFamily: 'Arial, sans-serif', fontSize: '16px', color: '#f0eef8',
            wordWrap: { width: boxW - 32 }, align: 'center', lineSpacing: 3,
        }).setOrigin(0.5);

        this.buildKeypad();

        this.continueBtn = makeButton(this, w / 2, this.keypadTopY() - 40, 170, 48, `${S.tutNext} ▶`, () => {
            if (this.steps[this.stepIdx]?.type === 'info') this.nextStep();
        }, { fill: 0xf5b940, fillDown: 0xffe27a, textColor: '#10142e', fontSize: 18 });

        this.keyHandler = (ev) => {
            if (ev.key >= '0' && ev.key <= '9') this.pressDigit(parseInt(ev.key, 10));
            else if (ev.key === 'Enter' && this.steps[this.stepIdx]?.type === 'info') this.nextStep();
            else if (ev.key === 'Escape') this.scene.start('Menu');
        };
        window.addEventListener('keydown', this.keyHandler);
        this.events.once('shutdown', () => window.removeEventListener('keydown', this.keyHandler));

        this.exampleIdx = 0;
        this.startExample();
    }

    startExample() {
        const example = EXAMPLES[this.exampleIdx];
        this.steps = buildSteps(example);
        this.stepIdx = 0;
        this.attempts = 0;
        this.progressText.setText(`${S.tutExample} ${this.exampleIdx + 1}/${EXAMPLES.length}`);
        this.buildColumnView(example);
        this.showStep();
    }

    // ---------- Opstillingen (samme udseende som i spillet) ----------

    buildColumnView(example) {
        if (this.colContainer) this.colContainer.destroy(true);
        this.pulse = null; // lå i containeren og er væk nu
        const { width: w } = this.scale;
        const ops = example.operands.map(String);
        const nCols = Math.max(...ops.map(s => s.length)) + 1;
        this.nCols = nCols;
        this.colDigits = new Array(nCols).fill(null);
        this.carryDigits = new Array(nCols).fill(null);

        const cellW = Math.min(52, (w - 80) / nCols);
        const gap = 6;
        this.boxH = 44;
        const rowGap = 42;
        const totalW = nCols * cellW + (nCols - 1) * gap;
        const x0 = (w - totalW) / 2;
        const colX = (c) => x0 + c * (cellW + gap) + cellW / 2;

        // Opstillingen bygges i lokale koordinater (top = 0) i en container,
        // som skaleres ned, hvis der er lidt plads mellem tekstboks og tastatur.
        const rowStart = 40;
        const lineOff = rowStart + (ops.length - 1) * rowGap + rowGap * 0.7;
        const ansOff = lineOff + this.boxH / 2 + 16;
        const totalH = ansOff + this.boxH / 2 + 16;
        const yCarry = 16;
        const yRow = (i) => yCarry + rowStart + i * rowGap;
        const yLine = yCarry + lineOff;
        const yAns = yCarry + ansOff;

        const areaTop = 198;
        const areaBottom = this.keypadTopY() - 68;
        const available = Math.max(80, areaBottom - areaTop);
        const s = Math.min(1, available / totalH);
        this.colContainer = this.add.container(
            (w / 2) * (1 - s),
            areaTop + (available - totalH * s) / 2,
        ).setScale(s);

        const objs = [];
        this.answerBoxes = [];
        this.carryBoxes = [];

        const digitStyle = {
            fontFamily: 'Courier New, monospace', fontSize: '32px', fontStyle: 'bold', color: '#ffffff',
        };

        for (let i = 1; i < ops.length; i++) {
            objs.push(this.add.text(x0 - 26, yRow(i), '+', { ...digitStyle, color: '#9aa3c7' }).setOrigin(0.5));
        }

        for (let c = 0; c < nCols; c++) {
            const p = nCols - 1 - c;
            const x = colX(c);

            if (p >= 1) {
                const g = this.add.graphics();
                const t = this.add.text(x, yCarry, '', {
                    fontFamily: 'Courier New, monospace', fontSize: '20px', fontStyle: 'bold', color: '#ffd75e',
                }).setOrigin(0.5);
                const hit = this.add.rectangle(x, yCarry, 44, 46, 0xffffff, 0.001).setInteractive();
                hit.on('pointerdown', () => this.tapCarry(p));
                this.carryBoxes[p] = { g, text: t, x, y: yCarry };
                objs.push(g, t, hit);
            }

            for (let i = 0; i < ops.length; i++) {
                const digit = ops[i][ops[i].length - 1 - p];
                if (digit !== undefined) {
                    objs.push(this.add.text(x, yRow(i), digit, digitStyle).setOrigin(0.5));
                }
            }

            const boxG = this.add.graphics();
            const boxText = this.add.text(x, yAns, '', { ...digitStyle, color: '#8be9fd' }).setOrigin(0.5);
            this.answerBoxes[p] = { g: boxG, text: boxText, x, y: yAns, w: cellW - 2 };
            objs.push(boxG, boxText);
        }

        objs.push(this.add.rectangle(w / 2, yLine, totalW + 36, 3, 0xffffff, 0.8));
        this.colContainer.add(objs);
        this.redrawBoxes();
    }

    // Boksen for det aktuelle skridt fremhæves og pulserer.
    redrawBoxes() {
        const step = this.steps ? this.steps[this.stepIdx] : null;
        const targetAns = step && step.type === 'digit' && step.kind === 'ans' ? step.p : -1;
        const targetCarry = step && (step.type === 'tap' || (step.type === 'digit' && step.kind === 'carry')) ? step.p : -1;
        const bh = this.boxH;

        for (let p = 0; p < this.nCols; p++) {
            const box = this.answerBoxes[p];
            if (box) {
                const active = p === targetAns;
                box.g.clear();
                box.g.fillStyle(active ? 0x233054 : 0x1c2340, 1);
                box.g.fillRoundedRect(box.x - box.w / 2, box.y - bh / 2, box.w, bh, 8);
                box.g.lineStyle(active ? 3 : 1.5, active ? 0x8be9fd : 0xffffff, active ? 1 : 0.3);
                box.g.strokeRoundedRect(box.x - box.w / 2, box.y - bh / 2, box.w, bh, 8);
                box.text.setText(this.colDigits[p] === null ? '' : String(this.colDigits[p]));
            }
            const cb = this.carryBoxes[p];
            if (cb) {
                const active = p === targetCarry;
                cb.g.clear();
                if (active) {
                    cb.g.fillStyle(0x233054, 1);
                    cb.g.fillRoundedRect(cb.x - 14, cb.y - 16, 28, 32, 6);
                }
                cb.g.lineStyle(active ? 3 : 1.5, active ? 0xffd75e : 0xffffff, active ? 1 : 0.35);
                cb.g.strokeRoundedRect(cb.x - 14, cb.y - 16, 28, 32, 6);
                cb.text.setText(this.carryDigits[p] === null ? '' : String(this.carryDigits[p]));
            }
        }
        this.placePulse(step);
    }

    placePulse(step) {
        if (this.pulse) { this.tweens.killTweensOf(this.pulse); this.pulse.destroy(); this.pulse = null; }
        if (!step || step.type === 'info') return;
        let x, y, pw, ph;
        if (step.type === 'tap' || step.kind === 'carry') {
            const cb = this.carryBoxes[step.p];
            if (!cb) return;
            x = cb.x; y = cb.y; pw = 40; ph = 44;
        } else {
            const box = this.answerBoxes[step.p];
            if (!box) return;
            x = box.x; y = box.y; pw = box.w + 12; ph = this.boxH + 12;
        }
        this.pulse = this.add.rectangle(x, y, pw, ph, 0x8be9fd, 0.18);
        this.colContainer.add(this.pulse);
        this.tweens.add({ targets: this.pulse, alpha: { from: 0.4, to: 0.08 }, scaleX: 1.12, scaleY: 1.12, duration: 650, yoyo: true, repeat: -1 });
    }

    // ---------- Skridt-motoren ----------

    showStep() {
        const step = this.steps[this.stepIdx];
        this.attempts = 0;
        this.narrText.setText(step.text);
        this.continueBtn.setVisible(step.type === 'info');
        if (step.celebrate) {
            sfx.correct();
            const { width: w } = this.scale;
            this.add.particles(w / 2, this.narrText.y + 90, 'spark', {
                speed: { min: 70, max: 210 }, lifespan: 700, scale: { start: 1, end: 0 },
                quantity: 24, emitting: false, tint: 0xffd75e,
            }).explode(24);
        }
        this.redrawBoxes();
    }

    nextStep() {
        sfx.tap();
        this.stepIdx++;
        if (this.stepIdx >= this.steps.length) {
            this.exampleIdx++;
            if (this.exampleIdx >= EXAMPLES.length) {
                this.finish();
                return;
            }
            this.startExample();
            return;
        }
        this.showStep();
    }

    tapCarry(p) {
        const step = this.steps[this.stepIdx];
        if (!step || step.type !== 'tap') return;
        if (p === step.p) {
            sfx.key();
            this.nextStep();
        } else {
            this.wrongTry(step);
        }
    }

    pressDigit(d) {
        const step = this.steps[this.stepIdx];
        if (!step || step.type !== 'digit') return;
        if (d === step.digit) {
            if (step.kind === 'ans') this.colDigits[step.p] = d;
            else this.carryDigits[step.p] = d;
            sfx.key();
            this.nextStep();
        } else {
            this.wrongTry(step);
        }
    }

    wrongTry(step) {
        sfx.wrong();
        this.attempts++;
        this.cameras.main.shake(120, 0.008);
        if (this.attempts >= 2 && step.hint && step.text !== step.hint) {
            this.narrText.setText(`${S.tutTryAgain}\n${step.hint}`);
        } else {
            this.narrText.setText(`${S.tutTryAgain}\n${step.text}`);
        }
    }

    finish() {
        const { width: w, height: h } = this.scale;
        this.narrText.setText(S.tutDone);
        this.continueBtn.setVisible(false);
        if (this.pulse) { this.tweens.killTweensOf(this.pulse); this.pulse.destroy(); this.pulse = null; }
        sfx.fanfare();
        this.add.particles(w / 2, h * 0.4, 'spark', {
            speed: { min: 90, max: 260 }, lifespan: 900, scale: { start: 1.2, end: 0 },
            quantity: 40, emitting: false, tint: [0xffd75e, 0x8be9fd, 0xb06cf0],
        }).explode(40);
        makeButton(this, w / 2, h * 0.6, 200, 56, S.tutFinish, () => this.scene.start('Menu'), {
            fill: 0xf5b940, fillDown: 0xffe27a, textColor: '#10142e', fontSize: 20,
        });
    }

    // ---------- Tastatur (kun cifre) ----------

    keypadTopY() {
        const { height: h } = this.scale;
        const btnH = Math.min(58, h * 0.075);
        return h - (btnH * 4 + 10 * 3) - 20;
    }

    buildKeypad() {
        const { width: w, height: h } = this.scale;
        const gap = 10;
        const btnW = Math.min((w - 28 - gap * 2) / 3, 110);
        const btnH = Math.min(58, h * 0.075);
        const rows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], [null, '0', null]];
        const kpW = btnW * 3 + gap * 2;
        const x0 = (w - kpW) / 2 + btnW / 2;
        const y0 = this.keypadTopY() + btnH / 2;

        rows.forEach((row, ri) => {
            row.forEach((key, ci) => {
                if (key === null) return;
                makeButton(this, x0 + ci * (btnW + gap), y0 + ri * (btnH + gap), btnW, btnH, key, () => {
                    this.pressDigit(parseInt(key, 10));
                }, { fontSize: 22, fill: 0x2c3352, fillDown: 0x454e73 });
            });
        });
    }
}
