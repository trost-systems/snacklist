# Categories

Snacklist classifies items automatically. Shoppers see items in walking order and can change the store or placement. The app keeps category names and controls hidden.

## Sub-features

- `cat-hidden` The list has store sections without category dividers. Add and edit offer no category picker.
- `cat-seed` The seeded list has 11 categories. A saved item can have a category without showing its name.
- `cat-baumarkt` Check hardware categories separately with the database tests in `supabase/tests/hardware_categories.test.sql`.

## How to get to it (user POV)

- From „Liste“ / “List”, add an item or open „Bearbeiten“ / “Edit” on an existing row. Inspect the store and placement options.
- Open „Läden“ / “Stores” in the header to manage stores.

## Driving it with Playwright

Preconditions: fresh German `demo-familie` on a healthy local instance.

- Run `helpers/drive.sh quick-add`. Pick the first catalogue suggestion for „Joghu“. Confirm „Joghurt“ is active exactly once in the member API and its stored category is „Kühlregal“. There should be no category picker in compact details or „Kühlregal“ heading on the list.
- Open `itemName(page, L, 'Nudeln')`. Inspect the „Bearbeiten“ group. Expect „Laden: Ohne Laden“ and placement, with no category chip. Cancel.
- Click the button named by `L('storesTitle')`. With no stores, expect „Laden hinzufügen“ and no category management row.

## Gotchas

- Omitting `hide-categories` from build flags cannot restore the old editor. The app always hides categories. The visible branch of `hide-categories.mjs` is obsolete.
- „Ohne Laden“ / “No store” can still name a section on the shopping list.
- For spelling variants and learned classifications see [classifier](classifier.md). For row order see [walking order](stores-walk-order.md).

**Last verified.** 28 December 2026 at `6268578e`, German web list, add, edit and stores with the saved Joghurt row.
