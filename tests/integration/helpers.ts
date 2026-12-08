import { assignPackage, createPackage } from "@/server/services/packages";

/**
 * Puts a test user on a package with effectively unlimited limits so
 * service tests are not exercising the default Free package's limits
 * (those have their own tests in packages.test.ts).
 */
export async function grantTestPackage(userId: string): Promise<void> {
  const pkg = await createPackage({
    name: `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    maxEvents: 100_000,
    maxGuestsPerEvent: 100_000,
    allowedTemplates: ["wedding-classic", "birthday-fun"],
    personalLinks: true,
    csvImport: true,
  });
  await assignPackage(userId, pkg.id);
}
