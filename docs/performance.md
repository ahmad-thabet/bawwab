# Performance

## What keeps pages light

- Public pages (landing, invitations) use no third-party scripts, fonts or images. Templates use CSS, system fonts and emoji.
- Invitations are server-rendered with no client JavaScript beyond Next.js itself.
- The Open Graph image is generated on request and cached by the platform.

## Budgets (checked in `pnpm test`)

| Page | Budget (HTML, uncompressed) |
| --- | --- |
| Landing page, each language | 60 KB |
| Each invitation template, each language, with sample content | 20 KB |

`tests/unit/page-weight.test.ts` also fails if these pages reference an image tag, a script by URL or a remote host.

## Not measured

Lighthouse scores (the plan asks for 90 or more on mobile) were not run: there is no Lighthouse tool in the build environment. Run it yourself against your deployment:

```bash
npx lighthouse https://your-site.example --only-categories=performance,seo,accessibility --form-factor=mobile
```
