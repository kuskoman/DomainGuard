<script setup lang="ts">
import { useAlertStore } from "@/stores/alerts";

const alertStore = useAlertStore();
</script>

<template>
  <div class="alerts" role="status">
    <div v-for="{ id, type, message } in alertStore.alerts" :key="id" class="alert" :data-type="type">
      <span>{{ message }}</span>
      <button type="button" @click="alertStore.removeAlert(id)">Dismiss</button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

.alerts {
  position: fixed;
  z-index: 10;
  right: space(5);
  bottom: space(5);
  display: grid;
  gap: space(2);
  width: min(26rem, calc(100vw - #{space(10)}));
}

.alert {
  display: flex;
  gap: space(4);
  align-items: baseline;
  justify-content: space-between;
  padding: space(3) space(4);
  border-radius: $radius;
  background: color(ink);
  color: color(ground);

  &[data-type="error"] {
    background: color(danger);
    color: color(on-danger);
  }
}

button {
  @include focus-ring(currentcolor);

  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 0.2em;
  cursor: pointer;
}
</style>
