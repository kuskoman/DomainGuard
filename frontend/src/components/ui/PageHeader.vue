<script setup lang="ts">
const { title } = defineProps<{ title: string }>();
</script>

<template>
  <header>
    <div class="text">
      <slot name="before" />
      <h1>{{ title }}</h1>
      <slot />
    </div>
    <div v-if="$slots.actions" class="actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

header {
  display: flex;
  flex-wrap: wrap;
  gap: space(4) space(8);
  align-items: end;
  justify-content: space-between;
  margin-bottom: space(8);
}

.text {
  display: grid;
  gap: space(2);
  min-width: 0;
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: space(2);
}
</style>
