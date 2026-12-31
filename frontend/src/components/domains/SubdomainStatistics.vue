<script setup lang="ts">
import { computed } from "vue";
import type { SslCertificate } from "@/api/interfaces/domains.responses";
import { getSubdomainStatistics } from "@/utils/subdomainStatistics";

const { domainName, certificates } = defineProps<{ domainName: string; certificates: SslCertificate[] }>();

const subdomains = computed(() => certificates.filter(({ hostname }) => hostname !== domainName));
const groups = computed(() => getSubdomainStatistics(subdomains.value));
</script>

<template>
  <section v-if="subdomains.length" aria-labelledby="subdomains-title">
    <h2 id="subdomains-title">{{ subdomains.length }} {{ subdomains.length === 1 ? "subdomain" : "subdomains" }}</h2>
    <!-- decorative, the same numbers are listed below -->
    <div class="bar" aria-hidden="true">
      <span
        v-for="{ status, label, count } in groups.filter(({ count }) => count)"
        :key="status"
        :data-status="status"
        :title="`${label}: ${count}`"
        :style="{ flexGrow: count }"
      />
    </div>
    <dl>
      <div v-for="{ status, label, count } in groups" :key="status" :data-status="status">
        <dt>{{ label }}</dt>
        <dd>{{ count }}</dd>
      </div>
    </dl>
  </section>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

@mixin status-fill {
  &[data-status="valid"] {
    --fill: #{color(brand)};
  }

  &[data-status="soon"] {
    --fill: #{color(warn)};
  }

  &[data-status="expired"] {
    --fill: #{color(danger)};
  }

  &[data-status="none"] {
    --fill: #{color(muted)};
  }

  &[data-status="pending"] {
    --fill: #{color(line)};
  }
}

section {
  display: grid;
  gap: space(5);
  margin-top: space(14);
}

.bar {
  display: flex;
  gap: 2px;
  height: 0.75rem;

  span {
    @include status-fill;

    flex-basis: 0;
    min-width: 4px;
    background: var(--fill);
  }
}

dl {
  display: flex;
  flex-wrap: wrap;
  gap: space(4) space(10);
  margin: 0;

  > div {
    @include status-fill;

    display: flex;
    flex-direction: column-reverse;
  }
}

dt {
  display: flex;
  gap: space(2);
  align-items: center;
  color: color(muted);
  font-size: 0.875rem;

  &::before {
    width: 0.625rem;
    height: 0.625rem;
    background: var(--fill);
    content: "";
  }
}

dd {
  @include title;

  margin: 0;
  font-size: 1.75rem;
  font-variant-numeric: tabular-nums;
}
</style>
