import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import manifest from "../manifest";
import { SITE_NAME, SITE_TAGLINE } from "../site";

const PUBLIC_DIR = fileURLToPath(new URL("../../../public", import.meta.url));
const REQUIRED_ICON_SIZES = ["192x192", "512x512"];

function readPngSize(publicPath: string): string {
  const png = readFileSync(`${PUBLIC_DIR}${publicPath}`);
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  return `${width}x${height}`;
}

describe("web app manifest", () => {
  const appManifest = manifest();
  const icons = appManifest.icons ?? [];

  it("names the app after site.ts, so renaming the product renames the app", () => {
    expect(appManifest.name).toBe(SITE_NAME);
    expect(appManifest.short_name).toBe(SITE_NAME);
    expect(appManifest.description).toBe(SITE_TAGLINE);
  });

  it("opens at the home page in its own window, like an installed app", () => {
    expect(appManifest.start_url).toBe("/");
    expect(appManifest.display).toBe("standalone");
  });

  it.each(REQUIRED_ICON_SIZES)("lists a %s PNG icon", (size) => {
    expect(
      icons.some((icon) => icon.sizes === size && icon.type === "image/png"),
    ).toBe(true);
  });

  it("offers a maskable icon so Android can crop it to its own shape", () => {
    expect(icons.some((icon) => icon.purpose === "maskable")).toBe(true);
  });

  it.each(icons.map((icon) => [icon.src, icon.sizes] as const))(
    "ships %s at its declared size %s",
    (src, sizes) => {
      expect(readPngSize(src)).toBe(sizes);
    },
  );
});
