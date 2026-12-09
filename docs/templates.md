# Templates

A template is a React component plus a manifest. Templates are code, not
database rows, so they are type-safe and reviewable.

## Anatomy

Each template lives in `src/templates/<key>/`:

```
src/templates/wedding-classic/
  index.ts        # registers the component + manifest
  manifest.ts     # key, names (en/ar), and the field schema
  component.tsx   # the invitation page
```

The manifest declares:

- `key`: the stable id used in URLs, packages and the database.
- Localized names (`en`, `ar`) shown in the template picker.
- `fields`: the editable content schema. Each field has an id, type,
  localized label, whether it is required, and an optional default.

The component receives:

- `content`: the validated field values (see
  `src/templates/content-schema.ts` — Zod validates everything the
  client saves and everything a guest page renders).
- `locale`: `"en" | "ar"` — render both languages from the same
  component.
- `guestName` (personal links only): the guest's name for a personal
  greeting.

## Adding a template

1. Copy an existing template directory and rename it.
2. Give the manifest a new unique `key`.
3. Register it in `src/templates/index.ts`.
4. Add the key to `allowed_templates` in any package that should offer
   it (the seeded Free package lists every shipped template).

That is all: the picker, editor, preview, validation, and public pages
pick it up automatically.

## Contributor kit

Create a skeleton with `pnpm template:new my-template`. It writes
`manifest.ts` (with English and Arabic sample data and a `license` note) and a
`Template.tsx`. Register it in `src/templates/index.ts`.

Preview it with dummy data at **Admin > Templates**, path
`/admin/templates/preview/<key>?lang=en` (or `ar`).

Checklist before opening a pull request:

- [ ] English and Arabic for the name and every field label.
- [ ] `license` says where fonts and images come from, and that they allow
      redistribution and commercial use. Prefer your own artwork and system fonts.
- [ ] `sample` content in both languages (dummy data only).
- [ ] Logical CSS properties and `dir` set from the locale.
- [ ] White text on a colored band has contrast 4.5:1 or more.
- [ ] Small page weight: no remote images or fonts.
- [ ] Look at it in both languages on a phone-sized screen.

`pnpm test` fails if a template lacks Arabic strings, a license note or valid
sample content.

## Rules

- Use logical CSS properties (`ms-*`, `ps-*`, `text-start`) so RTL works.
- Mobile-first. No third-party scripts or fonts on public pages.
- Fonts and images must allow redistribution and commercial use
  (OFL fonts, original or properly licensed images) — operators resell
  the product.
- Never put guest data in URLs or in metadata. `generateMetadata`
  exposes the event title only.

## Enabling and disabling

Operators toggle templates in **Admin > Templates**. A disabled template
cannot be used for new events; existing events keep rendering.
