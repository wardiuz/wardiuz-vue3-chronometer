<template>
    <section class="chrono" :class="`is-${status}`">
        <figure class="watch-figure">
            <svg
                class="watch-svg"
                viewBox="226 50 208 280"
                role="img"
                :aria-label="`Reloj digital: ${statusLabel}, ${display}`"
            >
                <defs>
                    <linearGradient id="hw-strap" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0" stop-color="#11161d" />
                        <stop offset="0.5" stop-color="#2c3746" />
                        <stop offset="1" stop-color="#11161d" />
                    </linearGradient>
                    <linearGradient id="hw-fade" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stop-color="#fff" stop-opacity="0" />
                        <stop offset="0.18" stop-color="#fff" />
                        <stop offset="0.82" stop-color="#fff" />
                        <stop offset="1" stop-color="#fff" stop-opacity="0" />
                    </linearGradient>
                    <mask id="hw-strap-mask" maskUnits="userSpaceOnUse" x="226" y="50" width="208" height="280">
                        <rect x="226" y="50" width="208" height="280" fill="url(#hw-fade)" />
                    </mask>
                    <linearGradient id="hw-case" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stop-color="#5c6a82" />
                        <stop offset="1" stop-color="#232a35" />
                    </linearGradient>
                    <linearGradient id="hw-screen" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stop-color="#0f2119" />
                        <stop offset="1" stop-color="#06100b" />
                    </linearGradient>
                    <filter id="hw-glow" x="-20%" y="-50%" width="140%" height="200%">
                        <feGaussianBlur stdDeviation="1.4" result="blur" />
                        <feMerge>
                            <feMergeNode in="blur" />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>
                    </filter>
                    <filter id="hw-shadow" x="-30%" y="-30%" width="160%" height="170%">
                        <feDropShadow dx="0" dy="12" stdDeviation="12" flood-color="#000" flood-opacity="0.5" />
                    </filter>
                </defs>

                <g class="watch" filter="url(#hw-shadow)">
                    <!-- Correa -->
                    <g mask="url(#hw-strap-mask)">
                        <rect x="285" y="0" width="90" height="370" rx="14" fill="url(#hw-strap)" />
                        <path class="stitch" d="M296 0 V370 M364 0 V370" />
                        <rect class="strap-keeper" x="281" y="270" width="98" height="14" rx="4" />
                        <circle class="strap-hole" cx="330" cy="300" r="4" />
                        <circle class="strap-hole" cx="330" cy="320" r="4" />
                        <circle class="strap-hole" cx="330" cy="340" r="4" />
                    </g>

                    <!-- Botones laterales -->
                    <g
                        v-for="p in pushers"
                        :key="`${p.x}-${p.y}`"
                        class="pusher"
                        :class="{ 'pusher--primary': p.primary, 'pusher--left': p.x < 330, 'is-disabled': p.disabled }"
                        role="button"
                        tabindex="0"
                        :aria-label="p.label"
                        :aria-disabled="p.disabled"
                        @click="!p.disabled && p.action()"
                        @keydown.enter.prevent="!p.disabled && p.action()"
                        @keydown.space.prevent="!p.disabled && p.action()"
                    >
                        <title>{{ p.label }}</title>
                        <rect :x="p.x" :y="p.y" width="14" height="20" rx="3" />
                    </g>

                    <!-- Caja y pantalla -->
                    <rect x="250" y="127" width="160" height="116" rx="28" fill="url(#hw-case)" stroke="#7c8ba3" stroke-width="1.5" />
                    <rect x="258" y="135" width="144" height="100" rx="21" fill="#141920" />
                    <text x="330" y="147" class="bezel-text">VUE · CHRONO</text>
                    <text x="330" y="231" class="bezel-text">WARDIUZ</text>

                    <rect class="screen" x="266" y="152" width="128" height="68" rx="9" fill="url(#hw-screen)" />
                    <text x="330" y="165" class="screen-label">{{ statusLabel }}</text>
                    <circle v-if="isRunning" class="run-dot" cx="384" cy="162" r="2.5" />
                    <text
                        x="330" y="198"
                        class="screen-time"
                        textLength="114"
                        lengthAdjust="spacingAndGlyphs"
                        filter="url(#hw-glow)"
                    >{{ display }}</text>
                    <rect x="273" y="207" width="114" height="4" rx="2" class="progress-track" />
                    <rect x="273" y="207" :width="114 * progress" height="4" rx="2" class="progress-fill" />
                </g>
            </svg>
        </figure>

        <div class="panel">
            <div class="panel-section">
                <h2 class="panel-title">Cuenta regresiva</h2>
                <div class="presets">
                    <button
                        v-for="m in presets"
                        :key="m"
                        type="button"
                        class="btn btn-preset"
                        :class="{ 'is-active': isActivePreset(m) }"
                        @click="startCountdown(m)"
                    >
                        {{ pad(m) }}<small>min</small>
                    </button>
                </div>
            </div>

            <div class="panel-section">
                <template v-if="mode === 'stopwatch'">
                    <h2 class="panel-title">Marcador de tiempo</h2>
                    <div class="row">
                        <button type="button" class="btn btn-mark" :disabled="!canMark" @click="mark">
                            ⚑ Marcar
                        </button>
                    </div>
                </template>
                <template v-else>
                    <h2 class="panel-title">Ajustar tiempo</h2>
                    <div class="row">
                        <button type="button" class="btn" :disabled="!canDecrease" @click="decrease">−1 min</button>
                        <button type="button" class="btn" :disabled="!canIncrease" @click="increase">+1 min</button>
                    </div>
                </template>
                <div class="row actions">
                    <button
                        type="button"
                        class="btn btn-primary"
                        :class="{ 'btn-danger': isRinging }"
                        @click="toggle"
                    >
                        {{ primaryLabel }}
                    </button>
                    <button type="button" class="btn btn-ghost" :disabled="mode === 'idle'" @click="reset">
                        Limpiar
                    </button>
                </div>
            </div>

            <p class="hint" aria-live="polite">{{ hint }}</p>
        </div>

        <div v-if="lapRows.length" class="laps">
            <h2 class="panel-title">Registros <span class="laps-count">{{ lapRows.length }}</span></h2>
            <div class="laps-head" aria-hidden="true">
                <span>#</span>
                <span>Tramo</span>
                <span>Total</span>
            </div>
            <ol class="laps-list">
                <li
                    v-for="row in lapRows"
                    :key="row.number"
                    class="laps-row"
                    :class="{ 'is-best': row.isBest, 'is-worst': row.isWorst }"
                >
                    <span class="laps-number">{{ pad(row.number) }}</span>
                    <span class="laps-time">
                        {{ row.lap }}
                        <small v-if="row.isBest" class="laps-tag">más corto</small>
                        <small v-if="row.isWorst" class="laps-tag">más largo</small>
                    </span>
                    <span class="laps-time laps-total">{{ row.total }}</span>
                </li>
            </ol>
        </div>
    </section>
</template>

<script src="./clock.js"></script>
<style scoped src="./clock.css"></style>
