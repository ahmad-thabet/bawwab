/**
 * Smoke e2e against a running server (CI: `pnpm start` on :3100).
 * Verifies the M5 acceptance criteria over real HTTP.
 */

const base = process.env.SMOKE_BASE_URL ?? "http://localhost:3100";

async function main() {
  // Seed through the app itself: create admin, event, publish via psql-free path.
  const { seed } = await import("tsx/esm/api").then((m) =>
    m.tsImport("../scripts/e2e-seed.ts", import.meta.url),
  );
  const { slug, draftSlug } = await seed();

  const expect = (cond, msg) => {
    if (!cond) {
      console.error(`FAIL: ${msg}`);
      process.exit(1);
    }
    console.log(`ok: ${msg}`);
  };

  const pub = await fetch(`${base}/i/${slug}`);
  expect(pub.status === 200, "published invite returns 200");
  const html = await pub.text();
  expect(html.includes("Layla"), "invite shows template content");
  expect(
    pub.headers.get("x-robots-tag") === "noindex, nofollow",
    "noindex header set",
  );
  expect(
    pub.headers.get("referrer-policy") === "no-referrer",
    "no-referrer header set",
  );

  const draft = await fetch(`${base}/i/${draftSlug}`);
  expect(draft.status === 404, "draft invite returns 404");

  const bogus = await fetch(`${base}/i/no-such-slug-12345`);
  expect(bogus.status === 404, "unknown slug returns 404");

  console.log("smoke e2e passed");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
