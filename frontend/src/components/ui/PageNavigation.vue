<script setup lang="ts">
import { computed } from "vue";
import BaseButton from "./BaseButton.vue";

const page = defineModel<number>({ required: true });
const { total, limit } = defineProps<{ total: number; limit: number }>();

const pages = computed(() => Math.max(1, Math.ceil(total / limit)));
</script>

<template>
  <nav v-if="pages > 1" aria-label="Pages">
    <BaseButton variant="quiet" :disabled="page <= 1" @click="page--">Previous</BaseButton>
    <span>Page {{ page }} of {{ pages }}</span>
    <BaseButton variant="quiet" :disabled="page >= pages" @click="page++">Next</BaseButton>
  </nav>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

nav {
  display: flex;
  gap: space(4);
  align-items: center;
  margin-top: space(6);
}
</style>
