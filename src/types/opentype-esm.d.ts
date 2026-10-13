/** Runtime ESM entry avoids the package's CommonJS/browser interop mismatch. */
declare module "opentype.js/dist/opentype.mjs" {
  export { parse } from "opentype.js";
}
