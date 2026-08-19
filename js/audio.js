// Lydeffekter uden lydfiler: Web Audio-oscillatorer.
let ctx = null;

function ac() {
    if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
}

function tone({ freq = 440, endFreq = null, type = 'sine', duration = 0.15, volume = 0.18, delay = 0 }) {
    try {
        const c = ac();
        if (!c) return;
        const t0 = c.currentTime + delay;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
        gain.gain.setValueAtTime(volume, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
        osc.connect(gain).connect(c.destination);
        osc.start(t0);
        osc.stop(t0 + duration + 0.02);
    } catch (e) { /* lyd er aldrig kritisk */ }
}

export const sfx = {
    tap()     { tone({ freq: 600, endFreq: 900, type: 'triangle', duration: 0.08, volume: 0.12 }); },
    key()     { tone({ freq: 380, type: 'square', duration: 0.04, volume: 0.06 }); },
    tick()    { tone({ freq: 220, type: 'square', duration: 0.03, volume: 0.05 }); },
    correct() {
        tone({ freq: 523, type: 'triangle', duration: 0.12, volume: 0.16 });
        tone({ freq: 659, type: 'triangle', duration: 0.12, volume: 0.16, delay: 0.10 });
        tone({ freq: 784, type: 'triangle', duration: 0.22, volume: 0.16, delay: 0.20 });
    },
    wrong() {
        tone({ freq: 220, endFreq: 130, type: 'sawtooth', duration: 0.25, volume: 0.12 });
    },
    buy() {
        tone({ freq: 880, type: 'sine', duration: 0.1, volume: 0.14 });
        tone({ freq: 1175, type: 'sine', duration: 0.1, volume: 0.14, delay: 0.09 });
        tone({ freq: 1568, type: 'sine', duration: 0.3, volume: 0.14, delay: 0.18 });
    },
    pop() { tone({ freq: 500, endFreq: 150, type: 'sine', duration: 0.15, volume: 0.1 }); },
};
