// Små fælles UI-byggeklodser til Phaser-scenerne.
import { sfx } from './audio.js';

// Knap: afrundet rektangel + tekst, samlet i en container.
export function makeButton(scene, x, y, w, h, label, onClick, opts = {}) {
    const fill = opts.fill ?? 0x2c3352;
    const fillDown = opts.fillDown ?? 0x454e73;
    const textColor = opts.textColor ?? '#f0eef8';
    const fontSize = opts.fontSize ?? 20;

    const g = scene.add.graphics();
    const draw = (color) => {
        g.clear();
        g.fillStyle(color, opts.alpha ?? 1);
        g.fillRoundedRect(-w / 2, -h / 2, w, h, Math.min(14, h / 3));
        if (opts.stroke !== false) {
            g.lineStyle(1.5, 0xffffff, 0.25);
            g.strokeRoundedRect(-w / 2, -h / 2, w, h, Math.min(14, h / 3));
        }
    };
    draw(fill);

    const txt = scene.add.text(0, 0, label, {
        fontFamily: 'Arial, sans-serif',
        fontSize: `${fontSize}px`,
        fontStyle: 'bold',
        color: textColor,
    }).setOrigin(0.5);

    const c = scene.add.container(x, y, [g, txt]);
    c.setSize(w, h);
    c.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
    if (c.input) c.input.cursor = 'pointer';
    c.on('pointerdown', () => {
        draw(fillDown);
        scene.time.delayedCall(90, () => { if (c.active) draw(fill); });
        sfx.key();
        onClick();
    });
    c.labelText = txt;
    return c;
}

// Blinkende stjernebaggrund, giver "ædelstensgrotte"-stemning.
export function addStarField(scene, count = 40) {
    const { width, height } = scene.scale;
    const stars = [];
    for (let i = 0; i < count; i++) {
        const s = scene.add.circle(
            Math.random() * width,
            Math.random() * height,
            Math.random() * 1.6 + 0.5,
            0xffffff,
            Math.random() * 0.5 + 0.15
        );
        scene.tweens.add({
            targets: s,
            alpha: 0.05,
            duration: 900 + Math.random() * 1800,
            yoyo: true,
            repeat: -1,
            delay: Math.random() * 2000,
        });
        stars.push(s);
    }
    return stars;
}

// Lille firkantet gnist-tekstur til partikler (laves én gang).
export function ensureSparkTexture(scene) {
    if (scene.textures.exists('spark')) return;
    const g = scene.make.graphics({ add: false });
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 4);
    g.generateTexture('spark', 8, 8);
    g.destroy();
}
