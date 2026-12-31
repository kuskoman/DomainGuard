<template>
  <svg viewBox="0 0 26 20" aria-hidden="true">
    <path class="ok" d="M0 0h26v5H0z" />
    <path class="soon" d="M0 7.5h15v5H0z" />
    <path class="critical" d="M0 15h6v5H0z" />
  </svg>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

svg {
  width: 1.625rem;
  height: 1.25rem;
}

.ok {
  fill: color(brand);
}

.soon {
  fill: color(warn);
}

.critical {
  fill: color(danger);
}
</style>
