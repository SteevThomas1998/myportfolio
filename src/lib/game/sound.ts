// Music is a Higgsfield track; the effects are synthesised. Both run through
// Web Audio: iPhones ignore the volume of an <audio> element.

const MUSIC = "/cinema/game/blackout-run.m4a"
const MUSIC_GAIN = 0.32
/** Lifts the effects clear of the music */
const EFFECTS_GAIN = 1.7
// 28 bars at 140 bpm: the file repeats after 48s and runs a little over, so looping inside it
// skips the silence encoders pad onto the ends
const LOOP = { start: 0.25, end: 48.25 }

export function createSound() {
    let ctx: AudioContext | null = null
    let on = false

    const tone = (freq: number, to: number, time: number, gain: number, type: OscillatorType = "sine", delay = 0) => {
        if (!on || !ctx) return
        const t = ctx.currentTime + delay
        const osc = ctx.createOscillator()
        const amp = ctx.createGain()
        osc.type = type
        osc.frequency.setValueAtTime(freq, t)
        osc.frequency.exponentialRampToValueAtTime(to, t + time)
        amp.gain.setValueAtTime(0.0001, t)
        amp.gain.exponentialRampToValueAtTime(gain * EFFECTS_GAIN, t + 0.012)
        amp.gain.exponentialRampToValueAtTime(0.0001, t + time)
        osc.connect(amp).connect(ctx.destination)
        osc.start(t)
        osc.stop(t + time + 0.02)
    }

    async function startMusic(audio: AudioContext) {
        try {
            const file = await fetch(MUSIC)
            const buffer = await audio.decodeAudioData(await file.arrayBuffer())
            if (audio.state === "closed") return
            const source = audio.createBufferSource()
            const gain = audio.createGain()
            source.buffer = buffer
            source.loop = true
            source.loopStart = LOOP.start
            source.loopEnd = LOOP.end
            gain.gain.value = MUSIC_GAIN
            source.connect(gain).connect(audio.destination)
            source.start(0, LOOP.start)
        } catch {
            // No music is fine; the game plays on
        }
    }

    return {
        /** Call from a click or key press, or the browser keeps it silent */
        play(enabled: boolean) {
            on = enabled
            if (!on) return void ctx?.suspend()
            if (!ctx) {
                ctx = new AudioContext()
                void startMusic(ctx)
            }
            void ctx.resume()
        },
        pause: () => void ctx?.suspend(),
        /** Some browsers only allow sound from inside a press, so retry on each one */
        wake() {
            if (on && ctx && ctx.state !== "running") void ctx.resume()
        },
        roar: () => {
            tone(95, 42, 1, 0.2, "sawtooth")
            tone(140, 55, 0.9, 0.12, "square", 0.08)
        },
        catch: () => tone(300, 210, 0.14, 0.07, "triangle"),
        bounce: () => tone(170, 620, 0.22, 0.09, "triangle"),
        turn: () => tone(330, 494, 0.3, 0.05, "square"),
        parry: () => [1047, 1568].forEach((f, i) => tone(f, f * 1.1, 0.12, 0.07, "square", i * 0.05)),
        slam: () => tone(90, 38, 0.35, 0.22, "square"),
        splash: () => tone(520, 160, 0.16, 0.025, "sawtooth"),
        grew: () => [220, 165].forEach((f, i) => tone(f, f * 0.8, 0.28, 0.09, "sawtooth", i * 0.14)),
        solved: () => [392, 523, 659, 784].forEach((f, i) => tone(f, f, 0.3, 0.06, "triangle", i * 0.09)),
        wrong: () => tone(196, 120, 0.3, 0.08, "square"),
        tool: () => [523, 784, 1047].forEach((f, i) => tone(f, f, 0.14, 0.06, "square", i * 0.07)),
        shielded: () => tone(880, 440, 0.25, 0.08, "triangle"),
        door: () => {
            tone(140, 90, 0.18, 0.09, "triangle")
            tone(90, 55, 0.3, 0.12, "sine", 0.2)
        },
        jump: () => tone(190, 340, 0.16, 0.07, "triangle"),
        slide: () => tone(240, 85, 0.28, 0.06, "sawtooth"),
        land: () => tone(110, 48, 0.12, 0.16),
        beam: () => tone(1250, 520, 0.12, 0.035, "sawtooth"),
        static: () => tone(170, 90, 0.16, 0.05, "square"),
        hit: () => tone(300, 80, 0.25, 0.1, "square"),
        fixed: () => [659, 988, 1319].forEach((f, i) => tone(f, f, 0.16, 0.05, "triangle", i * 0.06)),
        fall: () => tone(420, 70, 0.5, 0.08, "triangle"),
        skill: () => [784, 1175].forEach((f, i) => tone(f, f, 0.32, 0.07, "sine", i * 0.08)),
        /** Leader countdown: three pips, then the picture */
        light: () => {
            ;[0, 0.5, 1].forEach((d) => tone(1000, 1000, 0.08, 0.06, "square", d))
            ;[262, 330, 392, 523].forEach((f, i) => tone(f, f, 1.2, 0.06, "sine", 1.5 + i * 0.07))
        },
        destroy() {
            void ctx?.close()
        },
    }
}

export type Sound = ReturnType<typeof createSound>
