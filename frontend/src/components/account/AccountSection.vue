<script setup lang="ts">
const { title } = defineProps<{ title: string }>();
</script>

<template>
  <section>
    <h2>{{ title }}</h2>
    <div class="content"><slot /></div>
  </section>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

section {
  display: grid;
  grid-template-columns: 14rem minmax(0, 1fr);
  gap: space(4) space(8);
  padding-block: space(8);
  border-top: 1px solid color(line);

  @include until(tablet) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.content {
  max-width: 36rem;
}
</style>
