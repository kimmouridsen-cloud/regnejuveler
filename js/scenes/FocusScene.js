import { S } from '../strings.js';
import { state, save } from '../storage.js';
import { makeButton, ensureSparkTexture } from '../uiHelpers.js';
import { sfx } from '../audio.js';

const WRONG_PENALTY = 2;
const MAX_DIGITS = 4;

export class FocusScene extends Phaser.Scene {
    constructor() { super('Focus'); }

    init(data) {
        this.problem = data.problem;
        this.elapsed = 0;
        this.penalty = 0;
        this.inputStr = '';
        this.finished = false;
        this.columnMode = false;
        this.colObjects = null;
        this.usedArrange = false; // 'Stil op' brugt → ingen hovedregnings-bonus
    }

    currentPrize() {
        return Math.max(1, this.problem.basePrize - this.elapsed - this.penalty);
    }

    create() {
        ensureSparkTexture(this);
        const { width: w, height: h } = this.scale;

        // Mørkt tæppe der også blokerer tryk til scenen nedenunder.
        this.add.rectangle(w / 2, h / 2, w * 2, h * 2, 0x0a0e1f, 0.88).setInteractive();

        makeButton(this, 56, 40, 92, 42, `‹ ${S.back}`, () => this.abandon(), { fontSize: 15 });

        // Præmie, der tæller ned.
        this.prizeText = this.add.text(w / 2, h * 0.115, '', {
            fontFamily: 'Arial, sans-serif', fontSize: '34px', fontStyle: 'bold',
            color: '#ffd75e', stroke: '#4a3200', strokeThickness: 4,
        }).setOrigin(0.5);
        this.updatePrizeText();

        // Bonus-hint: svar uden opstilling giver dobbelt point.
        this.hintText = this.add.text(w / 2, h * 0.165, S.mentalHint, {
            fontFamily: 'Arial, sans-serif', fontSize: '14px', color: '#9aa3c7',
        }).setOrigin(0.5);

        // Selve regnestykket (på én linje). Skaleres ned hvis det er for bredt.
        this.problemText = this.add.text(w / 2, h * 0.24, `${this.problem.operands.join(' + ')} = ?`, {
            fontFamily: 'Arial, sans-serif', fontSize: '42px', fontStyle: 'bold', color: '#ffffff',
        }).setOrigin(0.5);
        if (this.problemText.width > w - 20) {
            this.problemText.setScale((w - 20) / this.problemText.width);
        }

        // Indtastet svar (på én linje).
        this.answerText = this.add.text(w / 2, h * 0.345, '', {
            fontFamily: 'Arial, sans-serif', fontSize: '40px', fontStyle: 'bold',
            color: '#8be9fd',
        }).setOrigin(0.5);
        this.updateAnswerText();

        // Feedback ("Rigtigt!" / "Forkert").
        this.feedbackText = this.add.text(w / 2, h * 0.435, '', {
            fontFamily: 'Arial, sans-serif', fontSize: '24px', fontStyle: 'bold', color: '#ff6b6b',
        }).setOrigin(0.5);

        // Knap der skifter mellem én linje og klassisk opstilling.
        this.arrangeBtn = makeButton(this, w / 2, h * 0.51, 150, 42, `📝 ${S.arrange}`, () => {
            this.toggleColumnMode();
        }, { fontSize: 16, fill: 0x1d3f76, fillDown: 0x4aa8ff });

        this.buildKeypad();

        // Nedtælling: 1 point pr. sekund fra det øjeblik stykket vises.
        this.decayTimer = this.time.addEvent({
            delay: 1000,
            loop: true,
            callback: () => {
                this.elapsed++;
                this.updatePrizeText();
                if (this.currentPrize() <= this.problem.basePrize * 0.25) sfx.tick();
            },
        });

        // Tastatur på desktop.
        this.keyHandler = (ev) => {
            if (this.finished) return;
            if (ev.key >= '0' && ev.key <= '9') this.pressDigit(ev.key);
            else if (ev.key === 'Backspace') this.pressBackspace();
            else if (ev.key === 'Enter') this.submit();
            else if (ev.key === 'Escape') this.abandon();
        };
        window.addEventListener('keydown', this.keyHandler);
        this.events.once('shutdown', () => window.removeEventListener('keydown', this.keyHandler));
    }

    // ---------- Klassisk opstilling ----------

    toggleColumnMode() {
        if (this.finished) return;
        this.columnMode = !this.columnMode;
        if (this.columnMode && !this.usedArrange) {
            this.usedArrange = true;
            this.hintText.setVisible(false);
        }
        this.inputStr = '';
        this.problemText.setVisible(!this.columnMode);
        this.answerText.setVisible(!this.columnMode);
        this.arrangeBtn.labelText.setText(this.columnMode ? `➖ ${S.inlineMode}` : `📝 ${S.arrange}`);
        if (this.columnMode) {
            this.buildColumnView();
        } else {
            this.destroyColumnView();
            this.updateAnswerText();
        }
    }

    buildColumnView() {
        const { width: w, height: h } = this.scale;
        const ops = this.problem.operands.map(String);
        // Mente kan højst blive antal tal minus 1 (fx 9+9+9 = 27 → mente 2).
        const maxCarry = ops.length - 1;
        // Én ekstra kolonne til venstre: summen kan få et ciffer mere.
        const nCols = Math.max(...ops.map(s => s.length)) + 1;
        this.nCols = nCols;
        this.colDigits = new Array(nCols).fill(null); // index = plads fra højre (0 = enere)
        this.carryVals = new Array(nCols).fill(0);

        // Med tre tal pakkes opstillingen lidt tættere, så alt stadig er over tastaturet.
        const compact = ops.length > 2;
        const cellW = Math.min(compact ? 50 : 54, (w - 80) / nCols);
        const gap = 6;
        const rowGap = compact ? 40 : 46;
        this.boxH = compact ? 42 : 46;
        const totalW = nCols * cellW + (nCols - 1) * gap;
        const x0 = (w - totalW) / 2;
        const colX = (c) => x0 + c * (cellW + gap) + cellW / 2;

        const yCarry = h * (compact ? 0.165 : 0.185);
        const yRow = (i) => yCarry + (compact ? 38 : 44) + i * rowGap;
        const yLine = yRow(ops.length - 1) + rowGap * 0.7;
        const yAns = yLine + this.boxH / 2 + 16;

        const objs = [];
        this.answerBoxes = [];

        const digitStyle = {
            fontFamily: 'Courier New, monospace',
            fontSize: compact ? '32px' : '36px',
            fontStyle: 'bold',
            color: '#ffffff',
        };

        // Plustegn ud for det nederste tal.
        objs.push(this.add.text(x0 - 26, yRow(ops.length - 1), '+', { ...digitStyle, color: '#9aa3c7' }).setOrigin(0.5));

        for (let c = 0; c < nCols; c++) {
            const p = nCols - 1 - c; // plads fra højre for denne kolonne
            const x = colX(c);

            // Mente-bokse over det øverste tal (ikke over enerne).
            // Tryk tæller op: tom → 1 → ... → maxCarry → tom.
            if (p >= 1) {
                const g = this.add.graphics();
                g.lineStyle(1.5, 0xffffff, 0.35);
                g.strokeRoundedRect(x - 14, yCarry - 16, 28, 32, 6);
                const t = this.add.text(x, yCarry, '', {
                    fontFamily: 'Courier New, monospace', fontSize: '20px', fontStyle: 'bold', color: '#ffd75e',
                }).setOrigin(0.5);
                const hit = this.add.rectangle(x, yCarry, 40, 44, 0xffffff, 0.001).setInteractive();
                hit.on('pointerdown', () => {
                    if (this.finished) return;
                    this.carryVals[p] = (this.carryVals[p] + 1) % (maxCarry + 1);
                    t.setText(this.carryVals[p] === 0 ? '' : String(this.carryVals[p]));
                    sfx.key();
                });
                objs.push(g, t, hit);
            }

            // Cifre i tallene, højrestillet.
            for (let i = 0; i < ops.length; i++) {
                const digit = ops[i][ops[i].length - 1 - p];
                if (digit !== undefined) {
                    objs.push(this.add.text(x, yRow(i), digit, digitStyle).setOrigin(0.5));
                }
            }

            // Svar-bokse under stregen.
            const boxG = this.add.graphics();
            const boxText = this.add.text(x, yAns, '', { ...digitStyle, color: '#8be9fd' }).setOrigin(0.5);
            this.answerBoxes[p] = { g: boxG, text: boxText, x, y: yAns, w: cellW - 2 };
            objs.push(boxG, boxText);
        }

        // Stregen under tallene.
        const line = this.add.rectangle(w / 2, yLine, totalW + 36, 3, 0xffffff, 0.8);
        objs.push(line);

        this.colObjects = objs;
        this.redrawAnswerBoxes();
    }

    destroyColumnView() {
        if (this.colObjects) {
            this.colObjects.forEach(o => o.destroy());
            this.colObjects = null;
        }
        this.answerBoxes = null;
    }

    // Tegner svar-boksene; den næste ledige (fra højre) fremhæves.
    redrawAnswerBoxes() {
        if (!this.answerBoxes) return;
        const nextP = this.colDigits.findIndex(d => d === null);
        const bh = this.boxH;
        for (let p = 0; p < this.nCols; p++) {
            const box = this.answerBoxes[p];
            if (!box) continue;
            const active = p === nextP;
            box.g.clear();
            box.g.fillStyle(0x1c2340, 1);
            box.g.fillRoundedRect(box.x - box.w / 2, box.y - bh / 2, box.w, bh, 8);
            box.g.lineStyle(active ? 2.5 : 1.5, active ? 0x8be9fd : 0xffffff, active ? 0.9 : 0.3);
            box.g.strokeRoundedRect(box.x - box.w / 2, box.y - bh / 2, box.w, bh, 8);
            box.text.setText(this.colDigits[p] === null ? '' : String(this.colDigits[p]));
        }
    }

    // ---------- Indtastning ----------

    pressDigit(d) {
        if (this.columnMode) {
            const p = this.colDigits.findIndex(v => v === null);
            if (p === -1) return;
            this.colDigits[p] = parseInt(d, 10);
            this.redrawAnswerBoxes();
            return;
        }
        if (this.inputStr.length >= MAX_DIGITS) return;
        this.inputStr += d;
        this.updateAnswerText();
    }

    pressBackspace() {
        if (this.columnMode) {
            let last = -1;
            for (let p = 0; p < this.nCols; p++) if (this.colDigits[p] !== null) last = p;
            if (last >= 0) {
                this.colDigits[last] = null;
                this.redrawAnswerBoxes();
            }
            return;
        }
        this.inputStr = this.inputStr.slice(0, -1);
        this.updateAnswerText();
    }

    currentInputValue() {
        if (this.columnMode) {
            let value = 0;
            let any = false;
            for (let p = 0; p < this.nCols; p++) {
                if (this.colDigits[p] !== null) {
                    value += this.colDigits[p] * Math.pow(10, p);
                    any = true;
                }
            }
            return any ? value : null;
        }
        return this.inputStr.length ? parseInt(this.inputStr, 10) : null;
    }

    clearInput() {
        this.inputStr = '';
        if (this.columnMode) {
            this.colDigits.fill(null);
            this.redrawAnswerBoxes();
        } else {
            this.updateAnswerText();
        }
    }

    updateAnswerText() {
        this.answerText.setText(this.inputStr.length ? this.inputStr : '· · ·');
        this.answerText.setColor(this.inputStr.length ? '#8be9fd' : '#454e73');
    }

    updatePrizeText() {
        const p = this.currentPrize();
        this.prizeText.setText(`💎 ${p} ${S.points}`);
        this.prizeText.setColor(p <= this.problem.basePrize * 0.25 ? '#ff6b6b' : '#ffd75e');
    }

    buildKeypad() {
        const { width: w, height: h } = this.scale;
        const margin = 14;
        const gap = 10;
        const btnW = Math.min((w - margin * 2 - gap * 2) / 3, 110);
        const btnH = Math.min(64, h * 0.085);
        const rows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], [S.clear, '0', S.ok]];
        const kpW = btnW * 3 + gap * 2;
        const x0 = (w - kpW) / 2 + btnW / 2;
        const y0 = h - (btnH * 4 + gap * 3) - 24 + btnH / 2;

        rows.forEach((row, ri) => {
            row.forEach((key, ci) => {
                const x = x0 + ci * (btnW + gap);
                const y = y0 + ri * (btnH + gap);
                const isOk = key === S.ok;
                const isClear = key === S.clear;
                makeButton(this, x, y, btnW, btnH, key, () => {
                    if (this.finished) return;
                    if (isOk) this.submit();
                    else if (isClear) this.pressBackspace();
                    else this.pressDigit(key);
                }, {
                    fontSize: 24,
                    fill: isOk ? 0x1f5c37 : (isClear ? 0x55247e : 0x2c3352),
                    fillDown: isOk ? 0x3ecf8e : (isClear ? 0xb06cf0 : 0x454e73),
                });
            });
        });
    }

    // ---------- Svar ----------

    submit() {
        if (this.finished) return;
        const value = this.currentInputValue();
        if (value === null) return;
        if (value === this.problem.answer) {
            this.onCorrect();
        } else {
            this.onWrong();
        }
    }

    onWrong() {
        state.stats.wrong++;
        save();
        this.penalty += WRONG_PENALTY;
        this.clearInput();
        this.updatePrizeText();
        sfx.wrong();
        this.cameras.main.shake(180, 0.012);
        this.feedbackText.setText(S.wrong).setColor('#ff6b6b').setAlpha(1);
        this.tweens.add({ targets: this.feedbackText, alpha: { from: 1, to: 0 }, delay: 900, duration: 500 });
    }

    onCorrect() {
        this.finished = true;
        this.decayTimer.remove();
        // Hovedregning (uden 'Stil op') belønnes med dobbelt point.
        const mult = this.usedArrange ? 1 : 2;
        const prize = this.currentPrize() * mult;

        state.points += prize;
        state.stats.solved++;
        state.stats.totalEarned += prize;
        state.stats.bestPrize = Math.max(state.stats.bestPrize, prize);
        state.stats.perTier[this.problem.tier] = (state.stats.perTier[this.problem.tier] || 0) + 1;
        save();

        sfx.correct();
        const { width: w, height: h } = this.scale;
        this.feedbackText
            .setText(`${S.correct} +${prize} ${S.points}${mult === 2 ? ' 🧠×2' : ''}`)
            .setColor('#3ecf8e')
            .setAlpha(1)
            .setScale(0.5);
        this.tweens.add({ targets: this.feedbackText, scale: 1.15, duration: 300, ease: 'Back.easeOut' });
        this.add.particles(w / 2, h * 0.3, 'spark', {
            speed: { min: 80, max: 240 },
            lifespan: 800,
            scale: { start: 1.2, end: 0 },
            quantity: 30,
            emitting: false,
            tint: 0xffd75e,
        }).explode(30);

        this.time.delayedCall(1300, () => this.finish({ solved: true, prize }));
    }

    abandon() {
        if (this.finished) return;
        this.finished = true;
        this.decayTimer.remove();
        state.stats.abandoned++;
        save();
        this.finish({ solved: false, prize: 0 });
    }

    finish(result) {
        const play = this.scene.get('Play');
        this.scene.resume('Play');
        play.events.emit('focus-done', result);
        this.scene.stop();
    }
}
