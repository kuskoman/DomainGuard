<script setup lang="ts">
import { ref } from "vue";
import { apiClient } from "@/api/client";
import { getErrorMessage } from "@/api/errors";
import BaseButton from "@/components/ui/BaseButton.vue";
import TextField from "@/components/ui/TextField.vue";
import { getSubdomainHostname, rules, validate } from "@/utils/formUtils";

const { domainId, domainName } = defineProps<{ domainId: string; domainName: string }>();
const emit = defineEmits<{ added: [] }>();

const name = ref("");
const error = ref("");
const isPending = ref(false);

const submit = async () => {
  const hostname = getSubdomainHostname(name.value, domainName);
  error.value = validate(name.value.trim(), [rules.required]) || validate(hostname, [rules.domain]);
  if (error.value) return;

  isPending.value = true;
  try {
    await apiClient.post(`/domains/${domainId}/certificates`, { hostname });
    name.value = "";
    emit("added");
  } catch (requestError) {
    error.value = getErrorMessage(requestError);
  } finally {
    isPending.value = false;
  }
};
</script>

<template>
  <form novalidate @submit.prevent="submit">
    <TextField
      v-model="name"
      label="Add a subdomain"
      :placeholder="`api.${domainName}`"
      hint="For subdomains that were not found automatically"
      autocapitalize="off"
      spellcheck="false"
      :error="error"
    />
    <BaseButton type="submit" variant="quiet" :loading="isPending">Add subdomain</BaseButton>
  </form>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

form {
  @include inline-form;

  align-items: start;
  margin-top: space(5);
}
</style>
