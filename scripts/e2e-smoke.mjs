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
  const { slug, draftSlug, guestCode, revokedCode } = await seed();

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

  const personal = await fetch(`${base}/g/${guestCode}`);
  expect(personal.status === 200, "personal link returns 200");
  const personalHtml = await personal.text();
  expect(personalHtml.includes("Frank E2E"), "personal link greets the guest");

  const revoked = await fetch(`${base}/g/${revokedCode}`);
  expect(revoked.status === 404, "revoked personal link returns 404");

  const bogusGuest = await fetch(`${base}/g/AAAAAAAAAAAAAAAAAAAAAA`);
  expect(bogusGuest.status === 404, "unknown guest code returns 404");

  console.log("smoke e2e passed");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
