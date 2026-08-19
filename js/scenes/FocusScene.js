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
        this.prizeText = this.add.text(w / 2, h * 0.13, '', {
            fontFamily: 'Arial, sans-serif', fontSize: '34px', fontStyle: 'bold',
            color: '#ffd75e', stroke: '#4a3200', strokeThickness: 4,
        }).setOrigin(0.5);
        this.updatePrizeText();

        // Selve regnestykket.
        this.problemText = this.add.text(w / 2, h * 0.24, `${this.problem.a} + ${this.problem.b} = ?`, {
            fontFamily: 'Arial, sans-serif', fontSize: '42px', fontStyle: 'bold', color: '#ffffff',
        }).setOrigin(0.5);

        // Indtastet svar.
        this.answerText = this.add.text(w / 2, h * 0.345, '', {
            fontFamily: 'Arial, sans-serif', fontSize: '40px', fontStyle: 'bold',
            color: '#8be9fd',
        }).setOrigin(0.5);
        this.updateAnswerText();

        // Feedback ("Rigtigt!" / "Forkert").
        this.feedbackText = this.add.text(w / 2, h * 0.435, '', {
            fontFamily: 'Arial, sans-serif', fontSize: '24px', fontStyle: 'bold', color: '#ff6b6b',
        }).setOrigin(0.5);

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

    pressDigit(d) {
        if (this.inputStr.length >= MAX_DIGITS) return;
        this.inputStr += d;
        this.updateAnswerText();
    }

    pressBackspace() {
        this.inputStr = this.inputStr.slice(0, -1);
        this.updateAnswerText();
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

    submit() {
        if (!this.inputStr.length || this.finished) return;
        if (parseInt(this.inputStr, 10) === this.problem.answer) {
            this.onCorrect();
        } else {
            this.onWrong();
        }
    }

    onWrong() {
        state.stats.wrong++;
        save();
        this.penalty += WRONG_PENALTY;
        this.inputStr = '';
        this.updateAnswerText();
        this.updatePrizeText();
        sfx.wrong();
        this.cameras.main.shake(180, 0.012);
        this.feedbackText.setText(S.wrong).setColor('#ff6b6b');
        this.tweens.add({ targets: this.feedbackText, alpha: { from: 1, to: 0 }, delay: 900, duration: 500 });
    }

    onCorrect() {
        this.finished = true;
        this.decayTimer.remove();
        const prize = this.currentPrize();

        state.points += prize;
        state.stats.solved++;
        state.stats.totalEarned += prize;
        state.stats.bestPrize = Math.max(state.stats.bestPrize, prize);
        state.stats.perTier[this.problem.tier] = (state.stats.perTier[this.problem.tier] || 0) + 1;
        save();

        sfx.correct();
        const { width: w, height: h } = this.scale;
        this.feedbackText
            .setText(`${S.correct} +${prize} ${S.points}`)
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
