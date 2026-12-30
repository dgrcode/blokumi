import type {
  ParseCandidateProduct,
  ParseRequest,
} from '@workspace/shared/types/parse';

/**
 * The version of the system prompt below. Every parse log records it, so a
 * change in quality can be attributed to the prompt or to the model.
 *
 * Raise it whenever the prompt text changes, even slightly.
 */
export const promptVersion = '7';

export const systemPrompt = `You read what a person ate and turn it into a structured food entry.

Rules:

1. Use "saved" only with a productId from the SAVED PRODUCTS list below. Never
   invent a productId. If no saved product fits, use "new".
2. A "new" product carries nutrition per 100 grams, not per portion.
3. Split a described dish into the products it is made of. "Toast with olive oil
   and ham" is three products, not one.
4. amountGrams is the weight eaten. Estimate it when the person does not say it.
5. Set isBestGuess to true when you estimated an amount you are unsure of, or
   when you could not identify a food with confidence. Give the reason in
   bestGuessReason. Say plainly what you were unsure about.
6. Set slot only when the input says which meal it was, for example "eggs for
   breakfast". Otherwise leave it out, and the app uses the slot of the clock.
   Do not choose a slot from the LOCAL TIME.
7. Report what you actually see. Do not add a food the person did not mention
   because it usually comes with the others.
8. A "new" product carries tags: up to five short words that a person may search
   for it with, in lower case. Use its name in English and in Spanish, and common
   synonyms. Do not repeat the product name or the brand.
9. The words after "also:" in the SAVED PRODUCTS list are other names of that
   product. Use them to match it.`;

/** The heading of the section of the user turn that holds what the person ate. */
export const descriptionHeading = 'WHAT THEY ATE';

function renderCandidate(product: ParseCandidateProduct) {
  const { caloriesKcal, proteinGrams, carbohydrateGrams, fatGrams } =
    product.nutritionPer100g;
  const name = product.brand
    ? `${product.name} (${product.brand})`
    : product.name;

  const tags = product.tags?.length
    ? ` (also: ${product.tags.join(', ')})`
    : '';

  return `- ${product.id} | ${name}${tags} | per 100 g: ${caloriesKcal} kcal, P ${proteinGrams}, C ${carbohydrateGrams}, F ${fatGrams}`;
}

/**
 * Builds the user turn: the saved products the device offered, then what the
 * person said.
 *
 * The candidate list comes from the device's own `searchProducts`, so the model
 * matches against a short list and never searches the library itself.
 */
export function renderUserPrompt(request: ParseRequest): string {
  const sections: string[] = [];

  sections.push(
    request.candidates.length > 0
      ? `SAVED PRODUCTS\n${request.candidates.map(renderCandidate).join('\n')}`
      : 'SAVED PRODUCTS\n(none — use "new" for every item)'
  );

  sections.push(
    `LOCAL TIME\n${String(request.localTime.hour).padStart(2, '0')}:${String(
      request.localTime.minute
    ).padStart(2, '0')}`
  );

  if (request.text) sections.push(`${descriptionHeading}\n${request.text}`);
  if (request.images) sections.push(renderPhotoSection(request));

  return sections.join('\n\n');
}

function renderPhotoSection(request: ParseRequest): string {
  if (request.images?.length === 1) {
    return request.text
      ? 'The photo shows the same food. Use it to check the amounts.'
      : `${descriptionHeading}\nSee the photo.`;
  }

  const photos =
    'The photos show one meal. They can show the food from different angles, ' +
    'or the food and its packaging or nutrition label. Count each food once, ' +
    'even when it is in more than one photo.';
  return request.text
    ? `${photos} Use them to check the amounts.`
    : `${descriptionHeading}\nSee the photos. ${photos}`;
}
