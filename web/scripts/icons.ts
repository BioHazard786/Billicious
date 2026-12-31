/** Draws every category's icon into `public/categories.svg`, one `<symbol>` each. */
import * as logos from "simple-icons";

import { ICONS } from "@/lib/categories";

const BRAND = "brand-";

const symbols = await Promise.all(
  ICONS.map(async (name) => {
    if (name.startsWith(BRAND)) {
      const logo = Object.values(logos).find(({ slug }) => slug === name.slice(BRAND.length));
      if (!logo) throw new Error(`Simple Icons has no ${name}`);
      return `<symbol id="${name}" viewBox="0 0 24 24"><path d="${logo.path}"/></symbol>`;
    }
    const file = Bun.file(`node_modules/@phosphor-icons/core/assets/regular/${name}.svg`);
    if (!(await file.exists())) throw new Error(`Phosphor has no ${name}`);
    const inside = (await file.text()).replace(/^<svg[^>]*>|<\/svg>$/g, "");
    return `<symbol id="${name}" viewBox="0 0 256 256">${inside}</symbol>`;
  }),
);
await Bun.write(
  "public/categories.svg",
  `<svg xmlns="http://www.w3.org/2000/svg">\n${symbols.join("\n")}\n</svg>\n`,
);
console.log(`${symbols.length} icons`);
