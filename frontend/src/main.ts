import "@fontsource-variable/archivo/wdth.css";
import "@/styles/global.scss";

import { createPinia } from "pinia";
import { createApp } from "vue";
import { apiClient } from "@/api/client";
import { getErrorStatus } from "@/api/errors";
import { useUserStore } from "@/stores/user";
import App from "./App.vue";
import router from "./router";

const app = createApp(App);
app.use(createPinia());

const userStore = useUserStore();

// session expired or was removed from another device
apiClient.interceptors.response.use(undefined, async (error: unknown) => {
  if (getErrorStatus(error) === 401 && userStore.isLoggedIn) {
    userStore.clearSession();
    await router.push({ path: "/user/login", query: { redirect: router.currentRoute.value.fullPath } });
  }
  throw error;
});

if (userStore.isLoggedIn) {
  userStore.initialize().catch(() => undefined);
}

app.use(router);
app.mount("#app");
