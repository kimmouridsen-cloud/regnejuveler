import { S } from '../strings.js';
import { state, currentProfile } from '../storage.js';
import { TIERS, newProblem } from '../problems.js';
import { makeButton, addStarField, ensureSparkTexture } from '../uiHelpers.js';
import { sfx } from '../audio.js';
import { openShop } from '../ui/shop.js';
import { openCollection } from '../ui/collection.js';

const BUBBLE_COUNT = 6;
const HUD_H = 64;
const ROUND_SECONDS = 120;

export class PlayScene extends Phaser.Scene {
    constructor() { super('Play'); }

    create() {
        this.bubbles = [];
        // Runden måles i "vægur"-tid, så uret også løber, mens man regner.
        this.roundStart = Date.now();
        this.roundPoints = 0;
        this.roundSolved = 0;
        this.roundOver = false;
        this.shownSeconds = -1;
        addStarField(this, 40);
        ensureSparkTexture(this);
        this.createOrbTextures();
        this.createHUD();

        const { width: w, height: h } = this.scale;
        this.physics.world.setBounds(0, HUD_H, w, h - HUD_H);

        for (let i = 0; i < BUBBLE_COUNT; i++) this.spawnBubble();

        // Resultat fra FocusScene (løst eller opgivet).
        this.events.on('focus-done', this.onFocusDone, this);

        this.scale.on('resize', this.onResize, this);
        this.events.once('shutdown', () => {
            this.scale.off('resize', this.onResize, this);
            this.events.off('focus-done', this.onFocusDone, this);
            this.focusedBubble = null;
        });
    }

    // Blanke krystalkugler, én tekstur pr. tier.
    createOrbTextures() {
        for (const t of TIERS) {
            const key = `orb${t.tier}`;
            if (this.textures.exists(key)) continue;
            const d = t.diameter;
            const r = d / 2;
            const base = Phaser.Display.Color.IntegerToColor(t.color);
            const dark = base.clone().darken(35);
            const light = base.clone().lighten(20);

            const g = this.make.graphics({ add: false });
            g.fillStyle(dark.color, 1);
            g.fillCircle(r, r, r);
            g.fillStyle(base.color, 1);
            g.fillCircle(r, r, r * 0.88);
            g.fillStyle(light.color, 0.85);
            g.fillCircle(r * 0.82, r * 0.8, r * 0.55);
            g.fillStyle(0xffffff, 0.5);
            g.fillEllipse(r * 0.66, r * 0.52, r * 0.5, r * 0.3);
            g.lineStyle(2, 0xffffff, 0.35);
            g.strokeCircle(r, r, r - 1);
            g.generateTexture(key, d, d);
            g.destroy();
        }
    }

    createHUD() {
        const { width: w } = this.scale;
        this.hudBg = this.add.rectangle(w / 2, HUD_H / 2, w, HUD_H, 0x10142e, 0.92).setDepth(10);
        this.pointsText = this.add.text(12, HUD_H / 2, '', {
            fontFamily: 'Arial, sans-serif', fontSize: '19px', fontStyle: 'bold', color: '#ffd75e',
        }).setOrigin(0, 0.5).setDepth(11);
        this.timerText = this.add.text(w / 2, HUD_H + 22, '', {
            fontFamily: 'Arial, sans-serif', fontSize: '22px', fontStyle: 'bold',
            color: '#f0eef8', stroke: '#10142e', strokeThickness: 4,
        }).setOrigin(0.5).setDepth(11);
        this.refreshHUD();

        const openOverlay = (fn) => {
            this.scene.pause();
            fn(() => { this.scene.resume(); this.refreshHUD(); });
        };
        this.shopBtn = makeButton(this, 0, HUD_H / 2, 70, 40, S.shop, () => openOverlay(openShop), { fontSize: 15 }).setDepth(11);
        this.collBtn = makeButton(this, 0, HUD_H / 2, 84, 40, S.collection.replace('Min ', ''), () => openOverlay(openCollection), { fontSize: 15 }).setDepth(11);
        this.menuBtn = makeButton(this, 0, HUD_H / 2, 40, 40, '☰', () => this.scene.start('Menu'), { fontSize: 18 }).setDepth(11);
        this.layoutHUD();
    }

    layoutHUD() {
        const { width: w } = this.scale;
        this.hudBg.setPosition(w / 2, HUD_H / 2).setSize(w, HUD_H);
        this.menuBtn.setPosition(w - 28, HUD_H / 2);
        this.collBtn.setPosition(w - 98, HUD_H / 2);
        this.shopBtn.setPosition(w - 180, HUD_H / 2);
        if (this.timerText) this.timerText.setPosition(w / 2, HUD_H + 22);
    }

    refreshHUD() {
        const name = currentProfile();
        this.pointsText.setText(name ? `💎 ${state.points} · ${name}` : `💎 ${state.points}`);
        // Klem teksten, så den ikke rammer Butik-knappen ved lange navne.
        this.pointsText.setScale(1);
        const maxW = this.scale.width - 236;
        if (this.pointsText.width > maxW) this.pointsText.setScale(maxW / this.pointsText.width);
    }

    roundRemaining() {
        return ROUND_SECONDS - (Date.now() - this.roundStart) / 1000;
    }

    updateTimer() {
        const secs = Math.max(0, Math.ceil(this.roundRemaining()));
        if (secs === this.shownSeconds) return;
        this.shownSeconds = secs;
        const m = Math.floor(secs / 60);
        const s = String(secs % 60).padStart(2, '0');
        this.timerText.setText(`⏱ ${m}:${s}`);
        this.timerText.setColor(secs <= 10 ? '#ff6b6b' : '#f0eef8');
        if (secs <= 10 && secs > 0) sfx.tick();
    }

    onResize() {
        const { width: w, height: h } = this.scale;
        this.physics.world.setBounds(0, HUD_H, w, h - HUD_H);
        this.layoutHUD();
        for (const b of this.bubbles) {
            const r = b.sprite.displayWidth / 2;
            b.sprite.x = Phaser.Math.Clamp(b.sprite.x, r, w - r);
            b.sprite.y = Phaser.Math.Clamp(b.sprite.y, HUD_H + r, h - r);
        }
    }

    spawnBubble() {
        const activeTiers = this.bubbles.map(b => b.problem.tier);
        const problem = newProblem(activeTiers);
        const tierDef = TIERS[problem.tier - 1];
        const d = tierDef.diameter;
        const r = d / 2;
        const { width: w, height: h } = this.scale;

        // Find en ledig plads (undgå at lande oven i en anden boble).
        let x = 0, y = 0;
        for (let tries = 0; tries < 30; tries++) {
            x = Phaser.Math.Between(r + 8, w - r - 8);
            y = Phaser.Math.Between(HUD_H + r + 8, h - r - 8);
            const clear = this.bubbles.every(b =>
                Phaser.Math.Distance.Between(x, y, b.sprite.x, b.sprite.y) > r + b.sprite.displayWidth / 2 + 12);
            if (clear) break;
        }

        const sprite = this.physics.add.image(x, y, `orb${problem.tier}`);
        sprite.setCircle(r);
        sprite.setBounce(1, 1);
        sprite.setCollideWorldBounds(true);
        const angle = Math.random() * Math.PI * 2;
        const speed = Phaser.Math.Between(15, 40);
        sprite.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);

        const label = this.add.text(x, y - d * 0.06, `${problem.basePrize}`, {
            fontFamily: 'Arial, sans-serif',
            fontSize: `${Math.round(d * 0.38)}px`,
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#10142e',
            strokeThickness: 4,
        }).setOrigin(0.5);
        const sub = this.add.text(x, y + d * 0.26, S.points, {
            fontFamily: 'Arial, sans-serif',
            fontSize: `${Math.max(9, Math.round(d * 0.14))}px`,
            color: 'rgba(255,255,255,0.85)',
        }).setOrigin(0.5);

        // Blød "ånde"-animation.
        sprite.setScale(0);
        this.tweens.add({
            targets: sprite, scale: 1, duration: 350, ease: 'Back.easeOut',
            onComplete: () => {
                if (!sprite.active) return;
                this.tweens.add({
                    targets: sprite, scale: 1.05,
                    duration: 1200 + Math.random() * 600,
                    yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
                });
            },
        });

        const bubble = { sprite, label, sub, problem };
        sprite.setInteractive({ useHandCursor: true });
        sprite.on('pointerdown', () => this.focusBubble(bubble));
        this.bubbles.push(bubble);
    }

    focusBubble(bubble) {
        if (this.focusedBubble || this.roundOver) return;
        this.focusedBubble = bubble;
        sfx.tap();
        this.scene.pause();
        this.scene.launch('Focus', { problem: bubble.problem });
    }

    onFocusDone(result) {
        const bubble = this.focusedBubble;
        this.focusedBubble = null;
        if (!bubble) return;
        this.roundPoints += result.prize;
        if (result.solved) this.roundSolved++;
        this.refreshHUD();
        this.popBubble(bubble, result.solved);
        // Løb tiden ud, mens man regnede, slutter runden når man er færdig med stykket.
        if (this.roundRemaining() <= 0) {
            this.endRound();
            return;
        }
        this.time.delayedCall(800, () => {
            if (this.scene.isActive() && !this.roundOver) this.spawnBubble();
        });
    }

    endRound() {
        if (this.roundOver) return;
        this.roundOver = true;
        this.updateTimer();
        sfx.fanfare();

        for (const b of this.bubbles) {
            b.sprite.disableInteractive();
            if (b.sprite.body) b.sprite.body.setVelocity(0, 0);
        }

        const { width: w, height: h } = this.scale;
        this.add.rectangle(w / 2, h / 2, w * 2, h * 2, 0x0a0e1f, 0.85).setDepth(20).setInteractive();
        // Konfetti: tiden der er gået, fejres – den stopper ikke bare.
        this.add.particles(w / 2, h * 0.28, 'spark', {
            speed: { min: 100, max: 300 },
            lifespan: 1100,
            scale: { start: 1.3, end: 0 },
            gravityY: 220,
            quantity: 50,
            emitting: false,
            tint: [0xffd75e, 0x8be9fd, 0xb06cf0, 0x3ecf8e],
        }).setDepth(22).explode(50);
        this.add.text(w / 2, h * 0.30, `⏱ ${S.timeUp}`, {
            fontFamily: 'Arial, sans-serif', fontSize: '32px', fontStyle: 'bold',
            color: '#ffd75e', stroke: '#4a3200', strokeThickness: 4,
        }).setOrigin(0.5).setDepth(21);
        this.add.text(w / 2, h * 0.41, `+${this.roundPoints} ${S.roundEarned}`, {
            fontFamily: 'Arial, sans-serif', fontSize: '30px', fontStyle: 'bold', color: '#3ecf8e',
        }).setOrigin(0.5).setDepth(21);
        this.add.text(w / 2, h * 0.475, `${this.roundSolved} ${S.solvedCount}`, {
            fontFamily: 'Arial, sans-serif', fontSize: '17px', color: '#9aa3c7',
        }).setOrigin(0.5).setDepth(21);

        const bw = Math.min(w * 0.62, 260);
        makeButton(this, w / 2, h * 0.58, bw, 58, S.playAgain, () => {
            this.scene.restart();
        }, { fill: 0xf5b940, fillDown: 0xffe27a, textColor: '#10142e', fontSize: 22 }).setDepth(21);
        makeButton(this, w / 2, h * 0.68, bw, 50, S.menuBtn, () => {
            this.scene.start('Menu');
        }).setDepth(21);
    }

    popBubble(bubble, solved) {
        this.bubbles = this.bubbles.filter(b => b !== bubble);
        bubble.sprite.disableInteractive();
        if (bubble.sprite.body) bubble.sprite.body.setVelocity(0, 0);

        if (solved) {
            this.add.particles(bubble.sprite.x, bubble.sprite.y, 'spark', {
                speed: { min: 60, max: 180 },
                lifespan: 600,
                scale: { start: 1, end: 0 },
                quantity: 18,
                emitting: false,
                tint: TIERS[bubble.problem.tier - 1].color,
            }).explode(18);
        }
        sfx.pop();
        this.tweens.add({
            targets: [bubble.sprite, bubble.label, bubble.sub],
            scale: 0, alpha: 0, duration: 250, ease: 'Back.easeIn',
            onComplete: () => {
                bubble.sprite.destroy();
                bubble.label.destroy();
                bubble.sub.destroy();
            },
        });
    }

    update() {
        for (const b of this.bubbles) {
            const d = b.sprite.displayWidth;
            b.label.setPosition(b.sprite.x, b.sprite.y - d * 0.06);
            b.sub.setPosition(b.sprite.x, b.sprite.y + d * 0.26);
        }
        if (!this.roundOver) {
            this.updateTimer();
            if (this.roundRemaining() <= 0 && !this.focusedBubble) this.endRound();
        }
    }
}
