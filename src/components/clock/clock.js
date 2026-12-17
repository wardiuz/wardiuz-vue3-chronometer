const SECOND = 1000;
const MINUTE = 60 * SECOND;
const MAX_COUNTDOWN = 60 * MINUTE;
const TICK_MS = 100;
const DEFAULT_TITLE = 'Cronómetro Vue 3';

const pad = (n) => String(n).padStart(2, '0');

// Tiempo con centésimas para los registros: 01:05.67 (o 1:01:05.67 si pasa de una hora).
const formatPrecise = (ms) => {
    const hundredths = Math.floor(ms / 10);
    const totalSeconds = Math.floor(hundredths / 100);
    const hours = Math.floor(totalSeconds / 3600);
    const base = `${pad(Math.floor((totalSeconds % 3600) / 60))}:${pad(totalSeconds % 60)}.${pad(hundredths % 100)}`;
    return hours ? `${hours}:${base}` : base;
};

export default {
    data: () => ({
        presets: [5, 10, 15, 20, 25, 30],
        mode: 'idle',       // 'idle' | 'countdown' | 'stopwatch'
        status: 'stopped',  // 'stopped' | 'running' | 'paused' | 'ringing'
        remainingMs: 0,     // cuenta regresiva: tiempo que falta
        totalMs: 0,         // cuenta regresiva: tiempo total (para la barra de progreso)
        elapsedMs: 0,       // cronómetro: tiempo transcurrido
        laps: [],           // cronómetro: marcas de tiempo { lapMs, totalMs }
    }),

    computed: {
        clock() {
            // En la cuenta regresiva se redondea hacia arriba: "05:00" al empezar y "00:00" solo al terminar.
            const totalSeconds = this.mode === 'countdown'
                ? Math.ceil(this.remainingMs / SECOND)
                : Math.floor(this.elapsedMs / SECOND);
            return {
                hours: pad(Math.floor(totalSeconds / 3600)),
                minutes: pad(Math.floor((totalSeconds % 3600) / 60)),
                seconds: pad(totalSeconds % 60),
            };
        },
        display() {
            const { hours, minutes, seconds } = this.clock;
            return `${hours}:${minutes}:${seconds}`;
        },
        isRunning() {
            return this.status === 'running';
        },
        isRinging() {
            return this.status === 'ringing';
        },
        progress() {
            if (this.mode !== 'countdown' || !this.totalMs) return 0;
            return this.remainingMs / this.totalMs;
        },
        statusLabel() {
            if (this.isRinging) return '¡TIEMPO!';
            // Tiempo configurado con ±1 min pero aún sin arrancar.
            if (this.status === 'paused' && this.mode === 'countdown' && this.remainingMs === this.totalMs) return 'LISTO';
            if (this.status === 'paused') return 'PAUSA';
            if (this.mode === 'countdown') return 'CUENTA ATRÁS';
            if (this.mode === 'stopwatch') return 'CRONÓMETRO';
            return 'LISTO';
        },
        primaryLabel() {
            if (this.isRinging) return 'Detener alarma';
            if (this.isRunning) return 'Pausar';
            if (this.status === 'paused' && this.remainingMs !== this.totalMs) return 'Reanudar';
            if (this.status === 'paused' && this.mode === 'stopwatch') return 'Reanudar';
            return 'Iniciar';
        },
        canIncrease() {
            return this.mode !== 'stopwatch' && !this.isRinging
                && this.remainingMs + MINUTE <= MAX_COUNTDOWN;
        },
        canMark() {
            return this.mode === 'stopwatch' && this.isRunning;
        },
        // Registros del más reciente al más antiguo; con 3 o más se marcan el tramo más corto y el más largo.
        lapRows() {
            const times = this.laps.map((l) => l.lapMs);
            const best = Math.min(...times);
            const worst = Math.max(...times);
            const highlight = this.laps.length >= 3 && best !== worst;
            return this.laps
                .map((l, i) => ({
                    number: i + 1,
                    lap: formatPrecise(l.lapMs),
                    total: formatPrecise(l.totalMs),
                    isBest: highlight && l.lapMs === best,
                    isWorst: highlight && l.lapMs === worst,
                }))
                .reverse();
        },
        canDecrease() {
            return this.mode === 'countdown' && !this.isRinging && this.remainingMs > MINUTE;
        },
        // Botones físicos a los lados del reloj (mismas acciones que el panel).
        pushers() {
            return [
                this.mode === 'stopwatch'
                    ? { x: 238, y: 146, label: 'Marcar tiempo', action: this.mark, disabled: !this.canMark }
                    : { x: 238, y: 146, label: 'Sumar 1 minuto', action: this.increase, disabled: !this.canIncrease },
                { x: 238, y: 204, label: 'Restar 1 minuto', action: this.decrease, disabled: !this.canDecrease },
                { x: 408, y: 146, label: this.primaryLabel, action: this.toggle, disabled: false, primary: true },
                { x: 408, y: 204, label: 'Limpiar', action: this.reset, disabled: this.mode === 'idle' },
            ];
        },
        hint() {
            if (this.isRinging) return 'Se acabó el tiempo. Detén la alarma para volver a empezar.';
            if (this.mode === 'stopwatch') return 'Pulsa Marcar para guardar el tiempo en la lista sin detener el cronómetro. Limpiar vuelve a cero y borra la lista.';
            if (this.mode === 'countdown') return 'Puedes sumar o restar minutos aunque la cuenta esté en marcha.';
            return 'Elige un tiempo o configúralo con ±1 min. Si pulsas Iniciar sin tiempo, funciona como cronómetro.';
        },
        documentTitle() {
            if (this.mode === 'idle') return DEFAULT_TITLE;
            return this.isRinging ? `⏰ ¡Tiempo! · ${DEFAULT_TITLE}` : `${this.display} · ${DEFAULT_TITLE}`;
        },
    },

    watch: {
        documentTitle: {
            handler(title) {
                document.title = title;
            },
            immediate: true,
        },
    },

    created() {
        // Propiedades no reactivas: no hace falta que Vue las observe.
        this.timer = null;
        this.lastTick = 0;
        this.alarm = null;
    },

    beforeUnmount() {
        this.stopTimer();
        this.stopAlarmSound();
        document.title = DEFAULT_TITLE;
    },

    methods: {
        pad,

        isActivePreset(minutes) {
            return this.mode === 'countdown' && this.totalMs === minutes * MINUTE;
        },

        startCountdown(minutes) {
            this.reset();
            this.mode = 'countdown';
            this.remainingMs = this.totalMs = minutes * MINUTE;
            this.run();
        },

        // Botón principal: Iniciar / Pausar / Reanudar / Detener alarma.
        toggle() {
            if (this.isRinging) return this.reset();
            if (this.isRunning) return this.pause();
            if (this.status === 'paused') return this.run();
            // Sin tiempo configurado: cronómetro ascendente.
            this.mode = 'stopwatch';
            this.elapsedMs = 0;
            this.run();
        },

        // Cronómetro: guarda el tiempo total y lo que duró el tramo desde la marca anterior, sin detenerlo.
        mark() {
            if (!this.canMark) return;
            this.tick();
            const previous = this.laps.length ? this.laps[this.laps.length - 1].totalMs : 0;
            this.laps.push({ lapMs: this.elapsedMs - previous, totalMs: this.elapsedMs });
        },

        increase() {
            if (!this.canIncrease) return;
            if (this.mode === 'idle') {
                this.mode = 'countdown';
                this.status = 'paused';
            }
            this.remainingMs += MINUTE;
            this.totalMs += MINUTE;
        },

        decrease() {
            if (!this.canDecrease) return;
            this.remainingMs -= MINUTE;
            this.totalMs = Math.max(this.totalMs - MINUTE, this.remainingMs);
        },

        run() {
            this.stopTimer();
            this.status = 'running';
            this.lastTick = Date.now();
            this.timer = setInterval(this.tick, TICK_MS);
        },

        // Se calcula con marcas de tiempo para no acumular desfase
        // (setInterval se retrasa, sobre todo con la pestaña en segundo plano).
        tick() {
            const now = Date.now();
            const delta = now - this.lastTick;
            this.lastTick = now;

            if (this.mode === 'countdown') {
                this.remainingMs = Math.max(0, this.remainingMs - delta);
                if (this.remainingMs === 0) this.finish();
            } else {
                this.elapsedMs += delta;
            }
        },

        pause() {
            this.tick();
            this.stopTimer();
            if (this.status === 'running') this.status = 'paused';
        },

        finish() {
            this.stopTimer();
            this.status = 'ringing';
            this.playAlarm();
        },

        reset() {
            this.stopTimer();
            this.stopAlarmSound();
            this.mode = 'idle';
            this.status = 'stopped';
            this.remainingMs = this.totalMs = this.elapsedMs = 0;
            this.laps = [];
        },

        stopTimer() {
            clearInterval(this.timer);
            this.timer = null;
        },

        playAlarm() {
            if (!this.alarm) {
                this.alarm = new Audio(`${import.meta.env.BASE_URL}alarm-clock.mp3`);
                this.alarm.loop = true;
            }
            this.alarm.currentTime = 0;
            // El navegador puede bloquear el audio; la alarma visual sigue funcionando.
            this.alarm.play().catch(() => {});
        },

        stopAlarmSound() {
            if (!this.alarm) return;
            this.alarm.pause();
            this.alarm.currentTime = 0;
        },
    },
};
