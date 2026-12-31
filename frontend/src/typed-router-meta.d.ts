import "vue-router";

declare module "vue-router" {
  interface RouteMeta {
    /** Page is available without logging in */
    public?: boolean;
  }
}
