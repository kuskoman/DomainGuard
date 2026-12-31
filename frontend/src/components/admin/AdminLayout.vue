<script setup lang="ts">
import { RouterLink } from "vue-router";
import PageHeader from "@/components/ui/PageHeader.vue";

const { title } = defineProps<{ title: string }>();
</script>

<template>
  <nav aria-label="Admin panel">
    <RouterLink to="/admin">Overview</RouterLink>
    <RouterLink to="/admin/users">Users</RouterLink>
    <RouterLink to="/admin/domains">Domains</RouterLink>
  </nav>
  <PageHeader :title="title"><slot name="description" /></PageHeader>
  <slot />
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

nav {
  display: flex;
  gap: space(2);
  margin-bottom: space(8);

  a {
    padding: space(2) space(4);
    border-radius: $radius;
    color: color(ink);
    text-decoration: none;

    &:hover {
      background: color(soft);
    }
  }

  .router-link-exact-active {
    background: color(soft);
    font-weight: 600;
  }
}
</style>
