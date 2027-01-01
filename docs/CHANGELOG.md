# Changelog

The versions before 1.0.0 were not public, so they have no commit in the public repo.

## 1.0.1

commit: [`b92ce80`](https://github.com/dgrcode/blokumi/commit/b92ce80)

### Changed

- The app has a new icon.
- Analytics shows yesterday at the top of the week, and the oldest day at the bottom.
- The text of "Share usage statistics" says that the app sends only the names of the screens and actions.

### Fixed

- "Today" shows the current day when the app opens again on a different day. Before, it could show the previous day.
- The text field of Log food fills the free space. Before, a long description was cut after about 5 lines.

## 1.0.0

commit: [`a2410aa`](https://github.com/dgrcode/blokumi/commit/a2410aa)

The first public version of Blokumi.

## 0.8.0

### Added

- Settings has a "Data" section. "Export data" writes the products, meals, targets and meal photos of the account to one file. The file is not encrypted.
- "Import data" adds the data of a file that you do not have. It does not change or delete your current data.

### Changed

- "Share meals and photos" stays on after a logout. The device keeps the choice for each account. The switch is off once after this update, so turn it on again.

### Fixed

- A meal does not point to a missing photo when the app cannot save the photo.

## 0.7.0

### Added

- Settings has a "Privacy" section with two switches. A sheet explains each switch before it turns on.
- "Share meals and photos" is off by default. While it is off, the server does not store the descriptions, photos and results of new meals. A logout turns it off.
- "Share usage statistics" is on by default. The app always sends error reports, also when it is off.

### Changed

- The usage statistics are anonymous. They have a random id for each installation, and no account, email or name.
- The app also reports uncaught errors.

## 0.6.0

This version needs the current web deploy. Versions before 0.6.0 cannot read the new parse response.

### Changed

- The parse can choose the meal from the description, for example "for breakfast".
- The Products page and the product search of an entry show all the products, not only the first 100.
- The weight of a product in an entry is saved when the field loses focus, and not only when the page closes.
- "Blocks per day" accepts only a whole number.
- A past day keeps the fat multiplier that it had.
- The parse and the check for the same product after a barcode scan need the pro plan or the admin role.
- Pending entries belong to one account. Another account on the same device does not see them.
- Settings shows the bundle version.
- The show bars choice on Home and the calories view return to their defaults once, after the update.
- Clearer texts on the loading, error and product pages.

### Fixed

- A second tap on "Add" does not log the food two times.
- "Not now" closes the "Update past entries?" sheet after a product edit.
- Sign-up and "Resend email" show the error message when they fail.
- The barcode scanner does not say that Open Food Facts could not be reached when the cause is a different error.

## 0.5.0

### Added

- A failed meal read shows the cause: storage, no connection, or other. "Retry" shows under the failed read, and screen readers read the error.
- Meal reads stay after an app restart. A read that was in progress when the app stopped shows as failed, and "Retry" sends it again.

### Changed

- The app uses Expo SDK 58.
- "Goals" is now "Targets" in Settings, Analytics, the calendar and the targets page.
- The entry page says "Back to home". The AI page is always "AI setup".
- A retry of a failed meal read only saves the result again when the read already has a result.
- An entry keeps a 128 px photo. When the photo cannot be saved, the app logs the entry without the photo.
- When the session expires, the app opens Log in.

### Removed

- The "Other" meal. An update moves each entry from an old "Other" meal to the meal for its clock time.

### Fixed

- "Save" on New product closes the form again.

## 0.4.2

### Removed

- The app no longer deletes the old query cache at start. Version 0.4.1 already deleted it.

## 0.4.1

### Changed

- The app is faster. Screens read the local database again only after a write, and not on each open.
- The splash screen stays until Home shows the data of the day. An entry opens with its data, without a loading screen.
- The calendar opens and changes month at once after a tap. A tab change starts its slide at once.
- Log food closes at once after "Add", and does not wait for the saved data.

### Removed

- The app no longer keeps a copy of the query cache in device storage. At start, the app deletes the copy that older versions wrote.

## 0.4.0

### Added

- A new Products page. Products show as rows with a search. The "Unverified" filter shows only the products to verify. A second tap on the Products tab scrolls to the top.
- The total weight of an entry shows on Home and on the entry page.
- The meal time shows next to the meal name on Home.
- Each meal on Home shows its share of the daily calorie goal.
- A toast shows after you remove a product from a meal or delete an entry. The product removal has an "Undo" button.
- The product page shows the calorie split of a product in a ring.
- A date picker opens from the chevron next to the date title.
- Analytics shows protein, carbs and fat in grams.
- VoiceOver reads the time and the total weight of an entry as words.

### Changed

- Home is the daily log. Analytics is a separate tab. A tap on the Home tab returns to today. The swipe between days on Home is removed.
- New design for Log food, the meal page, the product page and Settings. Meals are read in the background while you continue to use the app.
- Edit product opens as a sheet. Add a product opens as a partial sheet and adds only the first product that you tap.
- Goals are split into a Blocks screen and a Fat multiplier screen. The default goal is 25 blocks for each macro, with fat x2.
- The app remembers the show bars choice on the Log screen and on the meal page.
- Product nutrition is stored per 100 g with at most 2 decimals. An edit makes a new product revision only when the nutrition changes.
- The Analytics average counts only the days with calories. The calendar shows no dot on days with 0 kcal or without a calorie goal.
- Settings, Goals and Agent activity need a session.
- A parse on the server stops after 55 seconds and fails with a provider error. This needs the web deploy.

### Removed

- The onboarding flow.
- The "Count in" setting and the meal split. The mobile migrations remove them from the local database at app start.
- The on-goal delta and the agent entries footer on Analytics.

### Fixed

- The grams of a portion are saved when the entry closes. Before, a typed amount could be lost.
- A tab press goes only to the tab on screen. Before, a press on Analytics could scroll Products.
- A product rename alone no longer marks past entries as outdated.

## 0.3.0

### Added

- Take a photo with the camera in the log sheet. Before, a photo came only from
  the library.
- Up to 4 photos for one entry, from the camera, the library, or both. The
  library picker lets you choose more than one photo. Each photo has its own
  remove button. This needs the web deploy and the web migrations
  `0003_parse_log_image_urls` and `0004_drop_parse_log_image_url`. Without
  them, a parse with photos fails.

### Changed

- The saved products list in the log sheet is sorted by use, not by name.
  Products that you logged with the selected products come first. A shared
  entry counts more than a shared meal. Then come the products that you
  usually log near this time of day. When you open the sheet from a meal at
  another time, the list uses the time of that meal. The sort reads the last
  30 days.
- A new portion of a saved product starts at the median amount that you logged
  for that product, not at 100 g. A product that you never logged still starts
  at 100 g. This applies in the log sheet and when you add a product to an
  entry from the product library.

## 0.2.0

### Added

- Barcode scan on the new product screen. A scan fills the form. A product
  saved with the scanned values keeps the barcode and the source, and is
  verified. When the barcode is already saved, the app offers to open that
  product.
- Search tags on products. A search also finds a product by its tags. The new
  product and edit product forms have a "Search tags" field.
- The agent adds tags to the products that it creates, and it can read the tags
  of saved products. This needs the web deploy of the new prompt.
- A scan that renames a product keeps the old name as a tag.
- A clear button on the product search fields.
- Verification marks and brands in the saved products list of the log sheet.
- A product can be replaced in an entry. A sheet shows the product summary, and
  a comparison of the macros before and after the change.

### Changed

- The entry screen is read-only. A new edit screen has the title, the weights,
  the product list and the delete action.
- "Filed under" on the entry screen is a dropdown.
- Tap anywhere on an entry in the log to open it. The log no longer shows the
  source line or the "Looks right" note.
- In the log sheet, the title, the mode chips and the search field stay in place
  while the list scrolls. The sheet no longer shows the "Goes to ..." line.
- Bottom sheets use a raised color and the new type styles.

### Fixed

- Search ignores accents. "jamon" finds "jamón".
- Inputs clear when you leave a screen. This applies to the product search, the
  new product form, goals and AI setup.
- In the log sheet, a tap on a product clears the search, so the list is not
  empty.
- Search results do not flash while you type.

## 0.1.0

### Added

- Barcode scan for products. A product record that needs verification, and the
  edit screen, have a scan button. The scanner reads EAN-13, EAN-8, UPC-A and
  UPC-E barcodes and finds the product on Open Food Facts.
- Search by name on Open Food Facts, for a barcode that Open Food Facts does not
  know or for a product with incomplete values.
- A sheet that compares the saved values with the values from Open Food Facts.
  "Use these values" updates the product and verifies it.
- A check that the found product is the same food as the saved product. When
  the check finds a different food, the app asks "Did you scan the right
  product?". When the check fails, the app continues without it.
- Merge of duplicate products. When a saved product has the same barcode, the
  app offers "Merge", "Keep separate" and "Cancel". A merge moves all past
  portions to the saved product, gives them its values, and archives the
  scanned product.
- Product history shows how each change came in: barcode scan, Open Food Facts
  search, nutrition facts scan or manual update. It also shows merges.

### Changed

- The app asks for camera access to read barcodes. This needs the new native
  build.
