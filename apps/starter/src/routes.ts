/**
 * The admin panel's path, Payload's default, which `routes.admin` in the
 * config reads. The code that runs without the config (the proxy, the seed,
 * the end-to-end suite) reads it too, so a site that moves the panel changes
 * this line and renames the route directory `app/(payload)/admin`.
 */
export const ADMIN_ROUTE: `/${string}` = '/admin'
