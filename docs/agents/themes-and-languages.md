# Themes and languages

## Adding a theme

One folder in `src/lib/themes/<id>/`; no other code changes.

- `theme.ts` default-exports a `Theme` (`#lib/themes/index.ts`): `id` (the
  folder's name), `name` in every language, a `light` and a `dark` palette with
  every colour in `colours`, and `Art`. Optional: `season` (one theme per
  season) and `font` (self-hosted only).
- `Art.svelte` draws what sits behind the circle: decoration only, in a 390x262
  box that is cropped to fill. The theme step of first start also shows it as a
  small picture, in the theme's own colours. Draw your own; inline SVG, ids unique to the file.
- Keep periods in the reds and fertile days in the blues, so no theme swaps
  their meaning. A theme never changes layout, wording or the shape of a mark.
- `npm test` checks every palette for completeness and contrast. If a colour
  fails, change the colour, not the test.
- Look at it light and dark, at 320 px and wide.

The theme's `id` is stored in the settings; an unknown one shows as Watercolour.
Don't rename an `id`.

## Adding a language

1. `src/lib/i18n/<code>.ts` with the type `Messages`, like `pl.ts`; a missing
   text fails the build. Use `Intl.PluralRules` for counted words.
2. `#lib/i18n/index.svelte.ts`: `Language`, `messages`, `locales`,
   `detectLanguage`.
3. `settings.language` in `#lib/cycle/types.ts`. The language is stored, so this
   is a [format change](data.md#a-migration).
4. `name` in the `Theme` type and in every `theme.ts`.
5. The buttons on first start (`routes/start`) and the list in
   `routes/settings` (with its name in the message files).
6. Search for `language() === 'pl'`: the CSV separator and the doctor page's
   date style.
7. `i18n.test.ts`: add it to the lists. Its rules (no day called safe, no
   percentages, 112 in urgent advice) need the new language's words.
8. The README.

## The phone's own words

The app's language can differ from the phone's, and what the browser draws
follows the phone. So:

- Choose files with `FilePicker.svelte` and dates with `DateField.svelte`.
- Say what is wrong with an entry yourself: `novalidate`, never `required`.
- Ask in a `Dialog`, never with `confirm()`.
- Name a menu of the phone with `phoneTexts()`, so it reads as it does there.

`i18n.test.ts` checks the first three. The calendar that opens from a date
field, the share sheet and the print screen stay in the phone's language, and so
does the browser's question when unsaved text would be lost on closing.

## Health texts

Each carries its source as a comment in the message file. Reopen the source
before you change one, say what is typical and not what is true of the reader,
and name no country's health service in advice: "your doctor", and 112. A new
translation needs a reader who speaks the language.
