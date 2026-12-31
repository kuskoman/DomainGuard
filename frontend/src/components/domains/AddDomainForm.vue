<script setup lang="ts">
import { ref } from "vue";
import { apiClient } from "@/api/client";
import { getErrorMessage } from "@/api/errors";
import BaseButton from "@/components/ui/BaseButton.vue";
import TextField from "@/components/ui/TextField.vue";
import { cleanDomainName, rules, validate } from "@/utils/formUtils";

const emit = defineEmits<{ added: [] }>();

const name = ref("");
const error = ref("");
const isPending = ref(false);

const submit = async () => {
  const cleanName = cleanDomainName(name.value);
  error.value = validate(cleanName, [rules.required, rules.domain]);
  if (error.value) return;

  isPending.value = true;
  try {
    await apiClient.post("/domains", { name: cleanName });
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
      label="Domain name"
      placeholder="example.com"
      autocapitalize="off"
      spellcheck="false"
      :error="error"
    />
    <BaseButton type="submit" :loading="isPending">Add domain</BaseButton>
  </form>
</template>

<style lang="scss" scoped>
@use "@/styles" as *;

form {
  display: grid;
  grid-template-columns: minmax(0, 24rem) auto;
  gap: space(2);
  justify-content: start;
  margin-bottom: space(10);
}

.button {
  // aligned with the input below the label
  margin-top: 1.75rem;
}
</style>
