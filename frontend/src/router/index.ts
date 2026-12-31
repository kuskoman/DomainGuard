import { createRouter, createWebHistory } from "vue-router";
import { routes } from "vue-router/auto-routes";
import { useUserStore } from "@/stores/user";

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [...routes],
  scrollBehavior: (_to, _from, savedPosition) => savedPosition ?? { top: 0 },
});

router.beforeEach(async (to) => {
  const userStore = useUserStore();

  if (to.meta.public) {
    return true;
  }

  if (!userStore.isLoggedIn) {
    return { path: "/user/login", query: { redirect: to.fullPath } };
  }

  if (to.path.startsWith("/admin")) {
    if (!userStore.details) {
      await userStore.fetchDetails().catch(() => undefined);
    }
    return userStore.isAdmin || { path: "/domains" };
  }

  return true;
});

export default router;
