# Glossary

This file gives one name for each concept in Blokumi. Use these names in code, in docstrings and in issues. The UI can use other words. When it does, the entry gives the UI word.

Each entry lists the code names. "Old names" lists names that the code used before INT-23. Search for them to find code that still needs a rename. Remove the old names from this file when INT-23 is done.

## Food data

**Product** — a reusable food in the user's library. Its nutrition is always per 100 g. `Product` (the database row) is the only product shape in the app. Code: table `products`, type `Product`. Old names: `ProductRecord`, `SavedProduct`.

**Revision** — the version number of a product. It goes up when the nutrition of the product changes. A rename alone does not change it. Code: `products.revision`.

**Verify** — the user confirms the nutrition of a product. A product that the parse creates is not verified until the user confirms it. Code: `products.labelConfirmedAt`, product event action `verified`, `needsVerification`. UI: "Unverified", "to verify".

**Entry** — what one log creates. An entry belongs to one day and one slot, and it has one or more entry products. Code: table `entries`, type `Entry`. UI: "meal".

**Entry product** — one product with its grams and a copy of its nutrition at one revision, inside an entry. The copy keeps old totals the same when the product changes. A list of entry products is `entryProducts`, never `products`. Code: table `entry_products`, type `EntryProduct`, `parsedEntryProductSchema`. UI: "products", inside an entry. Old names: portion, item, `parsedItemSchema`.

**Use** — one time that a product was logged, seen from the product. Code: `countProductUses`, `listProductUses`, `ProductUseStats`, `rankProductsByUse`.

**Slot** — a section of a day: one of `breakfast`, `mid_morning`, `lunch`, `mid_afternoon`, `dinner` and `late_evening`. Each entry has one day and one slot, for example breakfast on 3 May. Code: type `Slot`, `slotValues`, the columns `entries.local_date` and `entries.slot`, `slotFromClock`, `slotLabels`. UI: the slot label, such as "Breakfast". One exception: on the entry page, the slot dropdown has the label "Meal". Old names: group, meal slot, slot kind, table `slots`, `SlotKind`, `MealSlotKind`, `slotKindValues`, `mealLabels`, `defaultSlot`, the parse keys `groupKind` and `targetGroupKind`, and the slot `other`, which is removed.

**Target** — the daily amount that the user aims for, for calories, protein, carbohydrate or fat. A target has a start date, so a past day keeps the target that it had. One save stores the 4 targets in one row. Code: table `nutrition_targets`, `getEffectiveTargets`, `saveTargets`, route `/targets`. Old names: goal, route `/goals`.

**Fat multiplier** — the Zone setting that puts n times the fat grams in one block. The app calculates it from the saved targets. Code: `fatMultiplierOf`, `FatBlockMultiplier`. Old names: block settings, table `block_settings`, `BlockSettings`, `getBlockSettings`.

**Recipe** — prepared food that combines products, which the user then logs by weight. This concept does not exist in the app yet. The code does not use "meal" for it.

**Data file** — the JSON file that "Export data" writes and "Import data" reads. It holds the records and the entry photos of one account. An import adds the records that are missing, and does not change or delete a record. Code: `features/data-transfer`, `DataFile`, `AccountRecords`. UI: "Export data", "Import data".

## Logging food

**Log** — the verb for adding an entry. The screen is "Log food". Code: `features/log-food`, `LogFoodScreen`. Old names: `features/add-food`.

**Pick** — the user chooses products and their grams. Code: method `pick`, `logPickedProducts`, `PickedProduct`. Old names: `saveSavedProductsEntry`, `StagedProduct`.

**Parse** — the model turns a description, photos or both into an entry. Code: method `parse`, `logParsedEntry`, `lib/parse`, tRPC `entries.parse`, table `parse_logs`. Old names: read, meal read.

**Pending entry** — an entry that the device parses and saves in the background. Home shows it until the entry is saved, or shows the error. Code: `PendingEntry`, `createPendingEntry`, `retryPendingEntry`, `discardPendingEntry`, `status: 'parsing' | 'error'`. Old names: `MealRead`, `startMealRead`, `retryMealRead`, `discardMealRead`, status `'reading'`.

**Description** — the text that the user types to log food. Code: `text` in the parse request.

**Prompt** — the text that the server sends to the model. Code: `prompt.ts` in the parse code. Do not use "prompt" for the text that the user types.

**Candidate** — a saved product that the device sends with a parse, so that the model can match the description to a product that the user already has. Code: `selectParseCandidates`, `candidateSearchTerms`.

**Method** — how the data of a product, an entry or a product event came in: `manual`, `pick`, `parse`, `barcode_scan` or `open_food_facts_search`. Entries use only `pick` and `parse`. Code: `methodValues` in `packages/shared`, with the subsets `ProductMethod` (`manual`, `parse`), `ProductEventMethod` and `EntryMethod`. Each SQLite check lists only the values of its table. Old names: `provenanceKind`, `sourceKind`, `actorKind`, and the product event `method`.

**Agent** — software that acts for the user. The main use is an external agent that logs food for the user. This feature does not exist yet. Today the only agent is the Blokumi agent: a person starts a parse, and the Blokumi agent processes it. The parse is still a method, not an actor. UI: "Blokumi agent", for example "Parsed by Blokumi agent" and "Added by Blokumi agent".

## Privacy

**Share meals** — the consent of the user to store the descriptions, the photos and the results of their meals, to improve the parse. It is off by default. The device keeps the choice for each account, also after a logout. Code: `useSharesMeals`, `setSharesMeals`, `shareMeals` in the parse request. UI: "Share meals and photos".

**Usage statistics** — the anonymous events that the app sends to PostHog, with a random id of the installation. They are on by default. Error reports are not part of them: the app always sends those. Code: `useShareUsage`, `lib/posthog.ts`. UI: "Share usage statistics". Do not call them "analytics", because Analytics is a screen.

## Screens

**Home** — the daily log, the first page of the tab pager. Code: `features/home`, `HomeScreen`, page key `home`. Old names: `features/log`, `LogScreen`, page key `log`.

**Analytics** — the second page of the tab pager. Code: `features/analytics`, `AnalyticsScreen`, `analytics-model.ts`. Old names: `features/dashboard`, `DashboardScreen`, `today-model.ts`.

**Products** — the product library, the third page of the tab pager. Code: `ProductLibraryScreen`.

**Tab pager** — the horizontal pager that holds Home, Analytics and Products. Code: route `(app)/index`, `features/tab-pager`, `TabPager`, `useTabPage`. Old names: `TodayPager`, `useDashboardPage`, route `(app)/dashboard`.

**Product page** — one product, with its nutrition, uses and history. Code: `ProductScreen`, `openProductDetail`, `useProductDetail`, `productDetailQuery`. Old names: `ProductRecordScreen`, `openProductRecord`.

**Outdated entry products** — the entry products of one product that use an older revision, where the user can apply the current nutrition. Code: route `product/[id]/outdated`, `OutdatedEntryProductsScreen`, `listOutdatedEntryProducts`. Old names: route `past-entries/[productId]`, `PastPortionsScreen`, `listOutdatedProductUses`.

**Settings** — the screen for targets, account and app information. Code: route `/settings`, `features/settings`, `SettingsScreen`. Old names: `/profile`, `features/you`, `YouScreen`.

**Agent setup** — a development screen with Agent activity and the BYOK form. Code: `features/ai-setup`, `AiSetupScreen` (to rename when the screen is finished). UI: "AI setup".

**BYOK** — "bring your own key": the user chooses a model and gives their own API key. The feature is behind `modelSetupEnabled`. Code: `ModelSetupSection`, `ai-setup.ts`, `schemas/model-catalog.ts`.

## Code conventions

**read** — load from storage, for example `readAiSetup`. Do not use "read" for the parse.

**get** — a database read in `db/queries`, for example `getDayLog`. A function that only calculates has no `get` prefix.

**Screen message** — the loading, empty, error or signed-out message in the content area of a screen. Code: `ScreenMessage`. Old names: `ReadState`.

**Queries and repositories** — `db/queries/{model}.ts` reads and writes the database, one file for each model. `features/{feature}/repository.ts` holds the actions of one feature. These actions call the queries and shape the data for the screen.

**"blokumi"** — the app name only. Do not use it as a prefix for tables, types, folders or routes.

**File names** — kebab-case for all `.ts` and `.tsx` files, for example `product-form.tsx`. Component names inside the files stay PascalCase.
