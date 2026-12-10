export type NavItem = { href: string; label: string };

export function isActive(pathname: string, href: string, all: NavItem[]): boolean {
  // Longest matching prefix wins, so /admin does not light up on /admin/clients.
  const best = all
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return best?.href === href;
}
