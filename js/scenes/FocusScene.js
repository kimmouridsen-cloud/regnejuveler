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

        // Matematikken centreres lodret mellem topbjælken og tastaturet.
        const mid = this.mathMidY();

        // Selve regnestykket (på én linje). Skaleres ned hvis det er for bredt.
        this.problemText = this.add.text(w / 2, mid - 55, `${this.problem.operands.join(' + ')} = ?`, {
            fontFamily: 'Arial, sans-serif', fontSize: '42px', fontStyle: 'bold', color: '#ffffff',
        }).setOrigin(0.5);
        if (this.problemText.width > w - 20) {
            this.problemText.setScale((w - 20) / this.problemText.width);
        }

        // Indtastet svar (på én linje).
        this.answerText = this.add.text(w / 2, mid + 40, '', {
            fontFamily: 'Arial, sans-serif', fontSize: '40px', fontStyle: 'bold',
            color: '#8be9fd',
        }).setOrigin(0.5);
        this.updateAnswerText();

        // Feedback ("Rigtigt!" / "Forkert") lige over tastaturet.
        this.feedbackText = this.add.text(w / 2, this.keypadTopY() - 34, '', {
            fontFamily: 'Arial, sans-serif', fontSize: '24px', fontStyle: 'bold', color: '#ff6b6b',
        }).setOrigin(0.5);

        // Knap der skifter mellem én linje og klassisk opstilling.
        // Ligger øverst på linje med Tilbage-knappen for at spare plads i midten.
        this.arrangeBtn = makeButton(this, w - 84, 40, 148, 42, `📝 ${S.arrange}`, () => {
            this.toggleColumnMode();
        }, { fontSize: 15, fill: 0x1d3f76, fillDown: 0x4aa8ff });

        this.buildKeypad();

        // Nedtælling: 1 point hvert 3. sekund fra det øjeblik stykket vises,
        // så der er ro til at regne ordentligt.
        this.decayTimer = this.time.addEvent({
            delay: 3000,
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

    // Overkant af tastaturet (samme regnestykke som i buildKeypad).
    keypadTopY() {
        const { height: h } = this.scale;
        const btnH = Math.min(64, h * 0.085);
        return h - (btnH * 4 + 10 * 3) - 24;
    }

    // Midtpunktet af det ledige felt mellem topbjælken og tastaturet.
    mathMidY() {
        const { height: h } = this.scale;
        return (h * 0.20 + this.keypadTopY()) / 2;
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
        // Én ekstra kolonne til venstre: summen kan få et ciffer mere.
        const nCols = Math.max(...ops.map(s => s.length)) + 1;
        this.nCols = nCols;
        this.colDigits = new Array(nCols).fill(null);   // index = plads fra højre (0 = enere)
        this.carryDigits = new Array(nCols).fill(null); // mente-noter over det øverste tal
        this.selected = { type: 'ans', p: 0 };          // markeret boks: start ved enerne

        // Med tre tal pakkes opstillingen lidt tættere, så alt stadig er over tastaturet.
        const compact = ops.length > 2;
        const cellW = Math.min(compact ? 50 : 54, (w - 80) / nCols);
        const gap = 6;
        const rowGap = compact ? 40 : 46;
        this.boxH = compact ? 42 : 46;
        const totalW = nCols * cellW + (nCols - 1) * gap;
        const x0 = (w - totalW) / 2;
        const colX = (c) => x0 + c * (cellW + gap) + cellW / 2;

        // Centrér hele opstillingen lodret i feltet over tastaturet.
        const rowStart = compact ? 38 : 44;
        const lineOff = rowStart + (ops.length - 1) * rowGap + rowGap * 0.7;
        const ansOff = lineOff + this.boxH / 2 + 16;
        const carryHalf = 16;
        const totalH = ansOff + this.boxH / 2 + carryHalf;
        const yCarry = this.mathMidY() - totalH / 2 + carryHalf;
        const yRow = (i) => yCarry + rowStart + i * rowGap;
        const yLine = yCarry + lineOff;
        const yAns = yCarry + ansOff;

        const objs = [];
        this.answerBoxes = [];
        this.carryBoxes = [];

        const digitStyle = {
            fontFamily: 'Courier New, monospace',
            fontSize: compact ? '32px' : '36px',
            fontStyle: 'bold',
            color: '#ffffff',
        };

        // Plustegn ud for hvert tal der lægges til (alle rækker undtagen den første).
        for (let i = 1; i < ops.length; i++) {
            objs.push(this.add.text(x0 - 26, yRow(i), '+', { ...digitStyle, color: '#9aa3c7' }).setOrigin(0.5));
        }

        const select = (type, p) => {
            if (this.finished) return;
            this.selected = { type, p };
            sfx.key();
            this.redrawBoxes();
        };

        for (let c = 0; c < nCols; c++) {
            const p = nCols - 1 - c; // plads fra højre for denne kolonne
            const x = colX(c);

            // Mente-bokse over det øverste tal (ikke over enerne).
            // Tryk markerer boksen; tal tastes med tastaturet nedenunder.
            if (p >= 1) {
                const g = this.add.graphics();
                const t = this.add.text(x, yCarry, '', {
                    fontFamily: 'Courier New, monospace', fontSize: '20px', fontStyle: 'bold', color: '#ffd75e',
                }).setOrigin(0.5);
                const hit = this.add.rectangle(x, yCarry, 44, 46, 0xffffff, 0.001).setInteractive();
                hit.on('pointerdown', () => select('carry', p));
                this.carryBoxes[p] = { g, text: t, x, y: yCarry };
                objs.push(g, t, hit);
            }

            // Cifre i tallene, højrestillet.
            for (let i = 0; i < ops.length; i++) {
                const digit = ops[i][ops[i].length - 1 - p];
                if (digit !== undefined) {
                    objs.push(this.add.text(x, yRow(i), digit, digitStyle).setOrigin(0.5));
                }
            }

            // Svar-bokse under stregen. Tryk markerer boksen.
            const boxG = this.add.graphics();
            const boxText = this.add.text(x, yAns, '', { ...digitStyle, color: '#8be9fd' }).setOrigin(0.5);
            const boxHit = this.add.rectangle(x, yAns, cellW + gap, this.boxH + 10, 0xffffff, 0.001).setInteractive();
            boxHit.on('pointerdown', () => select('ans', p));
            this.answerBoxes[p] = { g: boxG, text: boxText, x, y: yAns, w: cellW - 2 };
            objs.push(boxG, boxText, boxHit);
        }

        // Stregen under tallene.
        const line = this.add.rectangle(w / 2, yLine, totalW + 36, 3, 0xffffff, 0.8);
        objs.push(line);

        this.colObjects = objs;
        this.redrawBoxes();
    }

    destroyColumnView() {
        if (this.colObjects) {
            this.colObjects.forEach(o => o.destroy());
            this.colObjects = null;
        }
        this.answerBoxes = null;
        this.carryBoxes = null;
        this.selected = null;
    }

    // Tegner alle bokse; den markerede fremhæves.
    redrawBoxes() {
        if (!this.answerBoxes) return;
        const sel = this.selected;
        const bh = this.boxH;
        for (let p = 0; p < this.nCols; p++) {
            const box = this.answerBoxes[p];
            if (box) {
                const active = sel && sel.type === 'ans' && sel.p === p;
                box.g.clear();
                box.g.fillStyle(active ? 0x233054 : 0x1c2340, 1);
                box.g.fillRoundedRect(box.x - box.w / 2, box.y - bh / 2, box.w, bh, 8);
                box.g.lineStyle(active ? 2.5 : 1.5, active ? 0x8be9fd : 0xffffff, active ? 0.9 : 0.3);
                box.g.strokeRoundedRect(box.x - box.w / 2, box.y - bh / 2, box.w, bh, 8);
                box.text.setText(this.colDigits[p] === null ? '' : String(this.colDigits[p]));
            }
            const cb = this.carryBoxes[p];
            if (cb) {
                const active = sel && sel.type === 'carry' && sel.p === p;
                cb.g.clear();
                if (active) {
                    cb.g.fillStyle(0x233054, 1);
                    cb.g.fillRoundedRect(cb.x - 14, cb.y - 16, 28, 32, 6);
                }
                cb.g.lineStyle(active ? 2.5 : 1.5, active ? 0x8be9fd : 0xffffff, active ? 0.9 : 0.35);
                cb.g.strokeRoundedRect(cb.x - 14, cb.y - 16, 28, 32, 6);
                cb.text.setText(this.carryDigits[p] === null ? '' : String(this.carryDigits[p]));
            }
        }
    }

    // ---------- Indtastning ----------

    pressDigit(d) {
        if (this.columnMode) {
            const sel = this.selected || { type: 'ans', p: 0 };
            if (sel.type === 'carry') {
                // Menten skrives i den markerede boks; markeringen bliver stående.
                this.carryDigits[sel.p] = parseInt(d, 10);
            } else {
                this.colDigits[sel.p] = parseInt(d, 10);
                // Gå videre til næste kolonne mod venstre (som når man regner).
                if (sel.p < this.nCols - 1) this.selected = { type: 'ans', p: sel.p + 1 };
            }
            this.redrawBoxes();
            return;
        }
        if (this.inputStr.length >= MAX_DIGITS) return;
        this.inputStr += d;
        this.updateAnswerText();
    }

    pressBackspace() {
        if (this.columnMode) {
            const sel = this.selected;
            if (!sel) return;
            if (sel.type === 'carry') {
                this.carryDigits[sel.p] = null;
            } else if (this.colDigits[sel.p] !== null) {
                this.colDigits[sel.p] = null;
            } else if (sel.p > 0) {
                // Tom boks: hop en kolonne til højre og slet der.
                this.selected = { type: 'ans', p: sel.p - 1 };
                this.colDigits[sel.p - 1] = null;
            }
            this.redrawBoxes();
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
            this.selected = { type: 'ans', p: 0 };
            this.redrawBoxes();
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
