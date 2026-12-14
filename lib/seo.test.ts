import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  BRAND_LOGO_PATH,
  getBrandLogoUrl,
  getSiteStructuredData,
  serializeJsonLd,
} from "./seo";

function readPngDimensions(filePath: string) {
  const buf = fs.readFileSync(filePath);
  assert.equal(
    buf.subarray(0, 8).toString("hex"),
    "89504e470d0a1a0a",
    `${filePath} must be a valid PNG file`
  );
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test("getBrandLogoUrl resolves full absolute URL without duplicate slashes", () => {
  assert.equal(
    getBrandLogoUrl("https://singer-portfolio.pages.dev/"),
    `https://singer-portfolio.pages.dev${BRAND_LOGO_PATH}`
  );
  assert.equal(
    getBrandLogoUrl("https://example.com///"),
    `https://example.com${BRAND_LOGO_PATH}`
  );
});

test("getSiteStructuredData contains valid Organization and Person entities with brand logo", () => {
  const data = getSiteStructuredData("https://singer-portfolio.pages.dev");
  assert.equal(data["@context"], "https://schema.org");
  assert.ok(Array.isArray(data["@graph"]));

  const org = data["@graph"].find((item) => item["@type"] === "Organization");
  const person = data["@graph"].find((item) => item["@type"] === "Person");

  assert.ok(org, "Organization schema entity must exist");
  assert.equal(org.name, "Sonal Makwana");
  assert.equal(
    org.logo.url,
    "https://singer-portfolio.pages.dev/brand-logo.png"
  );
  assert.equal(org.image, "https://singer-portfolio.pages.dev/brand-logo.png");

  assert.ok(person, "Person schema entity must exist");
  assert.equal(person.name, "Sonal Makwana");
  assert.equal(
    person.image,
    "https://singer-portfolio.pages.dev/brand-logo.png"
  );
  assert.equal(
    person.logo,
    "https://singer-portfolio.pages.dev/brand-logo.png"
  );
});

test("serializeJsonLd escapes closing script tags safely and outputs valid JSON", () => {
  const serialized = serializeJsonLd({ name: "</script><script>alert(1)" });
  assert.equal(serialized.includes("<"), false);
  const parsed = JSON.parse(serialized);
  assert.equal(parsed.name, "</script><script>alert(1)");
});

test("public favicon and brand logo assets exist with required dimensions and robots.txt allows indexing", () => {
  const publicDir = path.resolve(process.cwd(), "public");
  assert.deepEqual(readPngDimensions(path.join(publicDir, "favicon-48x48.png")), {
    width: 48,
    height: 48,
  });
  assert.deepEqual(readPngDimensions(path.join(publicDir, "favicon-192x192.png")), {
    width: 192,
    height: 192,
  });
  assert.deepEqual(readPngDimensions(path.join(publicDir, "apple-touch-icon.png")), {
    width: 180,
    height: 180,
  });
  assert.deepEqual(readPngDimensions(path.join(publicDir, "brand-logo.png")), {
    width: 512,
    height: 512,
  });
  assert.ok(fs.existsSync(path.join(publicDir, "favicon.ico")));

  const robots = fs.readFileSync(path.join(publicDir, "robots.txt"), "utf8");
  assert.ok(robots.includes("Allow: /"));
  assert.equal(/Disallow:\s*\/(favicon|brand-logo|\s*$)/m.test(robots), false);
});
