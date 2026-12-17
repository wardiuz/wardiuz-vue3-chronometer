<template>
  <header class="app-header">
    <img src="./assets/logo.svg" alt="Logo de Vue" width="44" height="44" />
    <div>
      <h1>Cronómetro Vue.js 3</h1>
      <p>Cuenta regresiva y cronómetro en tu muñeca</p>
    </div>
  </header>

  <main>
    <Clock />
  </main>

  <footer class="app-footer">
    © {{ year }} ·<a href="https://twitter.com/warddiuz" target="_blank" rel="noopener noreferrer">Wardiuz</a>
  </footer>
</template>

<script>
import Clock from './components/clock/clock.vue'

export default {
  components: { Clock },
  data: () => ({
    year: new Date().getFullYear(),
  }),
}
</script>
