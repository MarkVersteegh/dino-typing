(function () {
    const app = window.MousePracticeApp = window.MousePracticeApp || {};

    const STORAGE_KEY = 'typing-sound';

    function arpeggio(freqs, step, duration, type, gain) {
        return freqs.map((f, i) => ({ f, t: i * step, d: duration, type, g: gain }));
    }

    const SOUNDS = {
        tap:      [{ f: 520, to: 640, t: 0, d: 0.06, type: 'sine', g: 0.07 }],
        shoot:    [{ f: 900, to: 1500, t: 0, d: 0.05, type: 'square', g: 0.03 }],
        hit:      [{ f: 660, to: 1100, t: 0, d: 0.1, type: 'triangle', g: 0.12 }],
        miss:     [{ f: 200, to: 150, t: 0, d: 0.1, type: 'sawtooth', g: 0.04 }],
        lifeLost: [
            { f: 520, to: 440, t: 0, d: 0.18, type: 'square', g: 0.12 },
            { f: 440, to: 330, t: 0.2, d: 0.18, type: 'square', g: 0.12 },
            { f: 330, to: 110, t: 0.4, d: 0.45, type: 'square', g: 0.12 }
        ],
        start:    arpeggio([440, 660], 0.09, 0.12, 'triangle', 0.1),
        levelUp:  arpeggio([523, 659, 784], 0.08, 0.14, 'triangle', 0.12),
        streak:   arpeggio([988, 1319], 0.06, 0.1, 'sine', 0.1),
        record:   arpeggio([523, 659, 784, 1047], 0.09, 0.2, 'triangle', 0.13),
        bird:     [
            { f: 2200, to: 3200, t: 0, d: 0.08, type: 'sine', g: 0.08 },
            { f: 2400, to: 3600, t: 0.12, d: 0.08, type: 'sine', g: 0.08 },
            { f: 2600, to: 3400, t: 0.24, d: 0.12, type: 'sine', g: 0.08 }
        ],
        gameOver: arpeggio([392, 330, 262], 0.16, 0.25, 'triangle', 0.12),
        complete: arpeggio([659, 784, 988], 0.08, 0.16, 'triangle', 0.1)
    };

    let ctx = null;

    function isEnabled() {
        return localStorage.getItem(STORAGE_KEY) !== 'off';
    }

    function setEnabled(enabled) {
        localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
    }

    function play(name) {
        if (!isEnabled()) return;
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === 'suspended') ctx.resume();
        const now = ctx.currentTime;
        SOUNDS[name].forEach(tone => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + tone.t;
            const end = start + tone.d;
            osc.type = tone.type;
            osc.frequency.setValueAtTime(tone.f, start);
            if (tone.to) osc.frequency.exponentialRampToValueAtTime(tone.to, end);
            gain.gain.setValueAtTime(tone.g, start);
            gain.gain.exponentialRampToValueAtTime(0.0001, end);
            osc.connect(gain).connect(ctx.destination);
            osc.start(start);
            osc.stop(end);
        });
    }

    function initToggle(button) {
        function render() {
            const on = isEnabled();
            button.textContent = on ? '🔊' : '🔇';
            button.title = on ? 'Geluid uitzetten' : 'Geluid aanzetten';
            button.setAttribute('aria-label', button.title);
            button.setAttribute('aria-pressed', String(!on));
        }
        button.addEventListener('click', () => {
            setEnabled(!isEnabled());
            render();
            play('hit');
        });
        render();
    }

    app.sound = { SOUNDS, isEnabled, setEnabled, play, initToggle };
})();
