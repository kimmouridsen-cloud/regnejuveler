// Lydeffekter uden lydfiler – men med rigtig lyddesign:
// lagdelte oscillatorer, filtreret støj, envelopes og en lille genereret
// rumklang, samlet bag en kompressor så intet klipper.
let ctx = null;
let master = null;
let reverb = null;
let reverbWet = null;

function ac() {
    if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.ratio.value = 6;
        comp.connect(ctx.destination);

        master = ctx.createGain();
        master.gain.value = 0.9;
        master.connect(comp);

        // Rumklang: et kort støj-impulssvar med eksponentielt henfald.
        try {
            const dur = 1.4;
            const rate = ctx.sampleRate;
            const buf = ctx.createBuffer(2, Math.floor(dur * rate), rate);
            for (let ch = 0; ch < 2; ch++) {
                const d = buf.getChannelData(ch);
                for (let i = 0; i < d.length; i++) {
                    d[i] = (Math.random() * 2 - 1) * Math.exp(-4.5 * (i / d.length));
                }
            }
            reverb = ctx.createConvolver();
            reverb.buffer = buf;
            reverbWet = ctx.createGain();
            reverbWet.gain.value = 1;
            reverb.connect(reverbWet).connect(comp);
        } catch (e) { reverb = null; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
}

// Send et signal til både master (tør) og evt. rumklang (våd).
function route(node, wet) {
    node.connect(master);
    if (reverb && wet > 0) {
        const send = ctx.createGain();
        send.gain.value = wet;
        node.connect(send).connect(reverb);
    }
}

// Én tone med attack/decay-envelope og valgfrit pitch-glid.
function voice({ freq = 440, endFreq = null, type = 'sine', delay = 0, dur = 0.2, peak = 0.15, attack = 0.005, wet = 0, detune = 0 }) {
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(Math.max(30, freq), t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    route(g, wet);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
}

// Filtreret støj – bruges til klik, plop, glimmer og "luft".
function noise({ delay = 0, dur = 0.1, peak = 0.1, attack = 0.002, type = 'bandpass', freq = 1000, endFreq = null, q = 1, wet = 0 }) {
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * (dur + 0.05)));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t0);
    if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g);
    route(g, wet);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
}

// Glasklokke-agtig tone: grundtone + uharmoniske overtoner (som en klokke).
function chime(freq, { delay = 0, dur = 0.6, peak = 0.13, wet = 0.35 } = {}) {
    voice({ freq, type: 'sine', delay, dur, peak, wet });
    voice({ freq: freq * 2.76, type: 'sine', delay, dur: dur * 0.55, peak: peak * 0.22, wet });
    voice({ freq: freq * 5.4, type: 'sine', delay, dur: dur * 0.3, peak: peak * 0.07, wet });
}

function safely(fn) {
    try { fn(); } catch (e) { /* lyd er aldrig kritisk */ }
}

export const sfx = {
    // Vandagtigt "blup", når en boble vælges.
    tap() {
        safely(() => {
            voice({ freq: 300, endFreq: 540, type: 'sine', dur: 0.1, peak: 0.16, wet: 0.1 });
            noise({ type: 'lowpass', freq: 900, dur: 0.05, peak: 0.05 });
        });
    },
    // Blødt klik til tastaturet.
    key() {
        safely(() => {
            noise({ type: 'bandpass', freq: 1900, q: 5, dur: 0.03, peak: 0.09 });
            voice({ freq: 720, type: 'sine', dur: 0.03, peak: 0.04 });
        });
    },
    // Dæmpet træklods-tik til nedtælling.
    tick() {
        safely(() => {
            noise({ type: 'bandpass', freq: 1100, q: 8, dur: 0.025, peak: 0.06 });
        });
    },
    // Glasklokke-arpeggio ved rigtigt svar.
    correct() {
        safely(() => {
            chime(523, { delay: 0 });
            chime(659, { delay: 0.09 });
            chime(784, { delay: 0.18 });
            chime(1047, { delay: 0.3, dur: 0.9, peak: 0.15 });
            noise({ type: 'highpass', freq: 6000, delay: 0.3, dur: 0.35, peak: 0.03, wet: 0.4 });
        });
    },
    // Blødt, venligt "womp" ved forkert svar – ikke skræmmende.
    wrong() {
        safely(() => {
            voice({ freq: 200, endFreq: 130, type: 'triangle', dur: 0.28, peak: 0.13, wet: 0.05 });
            voice({ freq: 100, type: 'sine', dur: 0.24, peak: 0.09 });
            noise({ type: 'lowpass', freq: 300, dur: 0.15, peak: 0.06 });
        });
    },
    // Krystal-"cha-ching" når man køber en ædelsten.
    buy() {
        safely(() => {
            chime(1319, { delay: 0, dur: 0.4 });
            chime(1760, { delay: 0.1, dur: 0.7, peak: 0.14 });
            [1047, 1319, 1568, 2093].forEach((f, i) => {
                voice({ freq: f, type: 'sine', delay: 0.18 + i * 0.05, dur: 0.18, peak: 0.05, wet: 0.4 });
            });
            noise({ type: 'highpass', freq: 4000, endFreq: 9000, delay: 0.15, dur: 0.5, peak: 0.04, wet: 0.5 });
        });
    },
    // Boble der brister.
    pop() {
        safely(() => {
            noise({ type: 'bandpass', freq: 900, endFreq: 300, q: 2, dur: 0.12, peak: 0.2 });
            voice({ freq: 550, endFreq: 160, type: 'sine', dur: 0.1, peak: 0.16 });
            noise({ type: 'highpass', freq: 3000, dur: 0.02, peak: 0.1 });
        });
    },
    // Lille fanfare til rundens afslutning og færdig tutorial.
    fanfare() {
        safely(() => {
            const melody = [523, 659, 784, 1047];
            melody.forEach((f, i) => {
                voice({ freq: f, type: 'triangle', delay: i * 0.14, dur: i === melody.length - 1 ? 0.7 : 0.16, peak: 0.13, wet: 0.25 });
                voice({ freq: f, type: 'sine', delay: i * 0.14, dur: 0.2, peak: 0.06, detune: 6, wet: 0.25 });
            });
            [262, 330, 392].forEach(f => {
                voice({ freq: f, type: 'sine', delay: 0.42, dur: 0.8, peak: 0.05, wet: 0.3 });
            });
        });
    },
    // Dyb glasklang, når man beundrer en ædelsten.
    gem() {
        safely(() => {
            chime(880, { dur: 1.1, peak: 0.12, wet: 0.55 });
            noise({ type: 'highpass', freq: 7000, delay: 0.05, dur: 0.4, peak: 0.02, wet: 0.5 });
        });
    },
};
