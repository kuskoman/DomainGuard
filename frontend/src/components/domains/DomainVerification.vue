<script setup lang="ts">
import { computed } from "vue";
import { apiClient } from "@/api/client";
import type { Domain } from "@/api/interfaces/domains.responses";
import BaseButton from "@/components/ui/BaseButton.vue";
import { useRequest } from "@/composables/useRequest";

const { domain } = defineProps<{ domain: Domain }>();
const emit = defineEmits<{ verified: [] }>();

const { isPending, run } = useRequest();

/** Must match VERIFICATION_SUBDOMAIN in the backend */
const record = computed(() => [
  { label: "Type", value: "TXT" },
  { label: "Name", value: `_domainguard.${domain.name}` },
  { label: "Value", value: domain.verificationToken },
]);

const verify = async () => {
  if (await run(() => apiClient.post(`/domains/${domain.id}/verify`), `${domain.name} is verified.`)) {
    emit("verified");
  }
};
</script>

<template>
  <section aria-labelledby="verification-title">
    <h2 id="verification-title">Verify that you own this domain</h2>
    <p>Add this record to the DNS of the domain. Checks start as soon as it is found.</p>
    <dl>
      <div v-for="{ label, value } in record" :key="label">
        <dt>{{ label }}</dt>
        <dd>{{ value }}</dd>
      </div>
    </dl>
    <BaseButton :loading="isPending" @click="verify">Verify domain</BaseButton>
  </section>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

section {
  display: grid;
  gap: space(5);
  justify-items: start;
}

p,
dl {
  margin: 0;
}

dl {
  width: 100%;
  border-top: 2px solid color(ink);

  > div {
    display: grid;
    grid-template-columns: 6rem minmax(0, 1fr);
    padding-block: space(3);
    border-bottom: 1px solid color(line);
  }
}

dt {
  color: color(muted);
}

dd {
  @include hostname;

  margin: 0;
  user-select: all;
}
</style>
