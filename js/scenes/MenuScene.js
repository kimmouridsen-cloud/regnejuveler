import { S } from '../strings.js';
import { state, currentProfile } from '../storage.js';
import { makeButton, addStarField } from '../uiHelpers.js';
import { openShop } from '../ui/shop.js';
import { openCollection } from '../ui/collection.js';
import { openProfilePicker } from '../ui/profile.js';

export class MenuScene extends Phaser.Scene {
    constructor() { super('Menu'); }

    create() {
        addStarField(this, 50);
        this.buildLayout();
        this.scale.on('resize', this.buildLayout, this);
        this.events.once('shutdown', () => {
            this.scale.off('resize', this.buildLayout, this);
            this.layout = null;
        });

        // Login: vælg spiller før der kan spilles.
        if (!currentProfile()) {
            openProfilePicker(() => this.refreshBalance());
        }
    }

    buildLayout() {
        if (this.layout) {
            this.layout.forEach(o => { this.tweens.killTweensOf(o); o.destroy(); });
        }
        const { width: w, height: h } = this.scale;
        const cx = w / 2;
        // Skalér den lodrette kolonne, så den også passer på lave/brede skærme.
        const k = Phaser.Math.Clamp(h / 700, 0.5, 1);
        const cy = h / 2;
        const yy = (offset) => cy + offset * k;

        const gemIcon = this.add.text(cx, yy(-240), '💎', { fontSize: `${Math.round(56 * k)}px` }).setOrigin(0.5);
        this.tweens.add({ targets: gemIcon, y: yy(-240) - 10, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

        const title = this.add.text(cx, yy(-160), S.title, {
            fontFamily: 'Arial, sans-serif', fontSize: `${Math.round(40 * k)}px`, fontStyle: 'bold',
            color: '#ffd75e', stroke: '#4a3200', strokeThickness: 5,
        }).setOrigin(0.5);

        const tagline = this.add.text(cx, yy(-112), S.tagline, {
            fontFamily: 'Arial, sans-serif', fontSize: '15px', color: '#9aa3c7',
        }).setOrigin(0.5);

        this.balanceText = this.add.text(cx, yy(-60), '', {
            fontFamily: 'Arial, sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#ffd75e',
        }).setOrigin(0.5);
        this.refreshBalance();

        const bw = Math.min(w * 0.72, 300);
        const playBtn = makeButton(this, cx, yy(20), bw, 62 * k, S.play, () => {
            this.scene.start('Play');
        }, { fill: 0xf5b940, fillDown: 0xffe27a, textColor: '#10142e', fontSize: 24 });

        const shopBtn = makeButton(this, cx, yy(100), bw, 54 * k, `🛒 ${S.shop}`, () => {
            openShop(() => this.refreshBalance());
        });

        const collBtn = makeButton(this, cx, yy(172), bw, 54 * k, `💎 ${S.collection}`, () => {
            openCollection(() => this.refreshBalance());
        });

        const tutBtn = makeButton(this, cx, yy(244), bw, 54 * k, `📖 ${S.tutorial}`, () => {
            this.scene.start('Tutorial');
        });

        const switchBtn = makeButton(this, cx, yy(312), bw * 0.7, 42 * k, `👤 ${S.switchPlayer}`, () => {
            openProfilePicker((name) => { if (name) this.refreshBalance(); }, true);
        }, { fontSize: 15, fill: 0x1c2340, fillDown: 0x2c3352 });

        this.layout = [gemIcon, title, tagline, this.balanceText, playBtn, shopBtn, collBtn, tutBtn, switchBtn];
    }

    refreshBalance() {
        if (this.balanceText && this.balanceText.active) {
            const name = currentProfile();
            const balance = `💎 ${state.points} ${S.points}`;
            this.balanceText.setText(name ? `👤 ${name} · ${balance}` : balance);
        }
    }
}
