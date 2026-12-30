import type {
  ParseCandidateProduct,
  ResolvedParseResult,
} from '@workspace/shared/types/parse';
import {
  createEntryWithProducts,
  searchProducts,
  type CreatedEntry,
  type NewProductWithEvent,
  type NutritionDatabase,
} from '@/db/queries';
import type { Product } from '@/db/schema';
import { uniqueTags } from '@/features/products/product-view';

/**
 * The most saved products one parse may offer the model. `parseRequestSchema`
 * rejects a request that carries more.
 */
export const maxParseCandidates = 50;

/** The shortest word that is worth matching against a product name. */
const minSearchTermLength = 3;

/** The most words of a description that are used to pick candidates. */
const maxSearchTerms = 8;

export function parseCandidateFromRow(product: Product): ParseCandidateProduct {
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    tags: product.tags,
    nutritionPer100g: {
      caloriesKcal: product.caloriesKcalPer100g,
      proteinGrams: product.proteinGramsPer100g,
      carbohydrateGrams: product.carbohydrateGramsPer100g,
      fatGrams: product.fatGramsPer100g,
    },
  };
}

/** The distinct words of a description that can match a product name. */
export function candidateSearchTerms(text: string | undefined): string[] {
  const words = text?.toLowerCase().match(/\p{Letter}+/gu) ?? [];
  const terms = words.filter(word => word.length >= minSearchTermLength);
  return [...new Set(terms)].slice(0, maxSearchTerms);
}

/**
 * Picks the saved products to offer the model.
 *
 * A parse carries at most `maxParseCandidates`, which is fewer than a full
 * library. The words of the description choose first, so the products the user
 * probably means are always offered, and the rest of the library fills the
 * remaining places.
 */
export function selectParseCandidates(
  database: NutritionDatabase,
  input: { userId: string; text?: string }
): ParseCandidateProduct[] {
  const rows = new Map<string, Product>();

  for (const term of candidateSearchTerms(input.text)) {
    if (rows.size >= maxParseCandidates) break;
    const matches = searchProducts(database, {
      userId: input.userId,
      query: term,
      limit: maxParseCandidates,
    });
    for (const row of matches) rows.set(row.id, row);
  }

  if (rows.size < maxParseCandidates) {
    const rest = searchProducts(database, {
      userId: input.userId,
      limit: maxParseCandidates,
    });
    for (const row of rest) rows.set(row.id, row);
  }

  return [...rows.values()]
    .slice(0, maxParseCandidates)
    .map(parseCandidateFromRow);
}

interface SaveParsedEntryInput {
  userId: string;
  localDate: string;
  consumedAt: Date;
  sourceText: string | null;
  sourceImageUris: string[];
  /** The row in the server's parse log that produced this result. */
  parseLogId: string;
  result: ResolvedParseResult;
}

/**
 * Writes a parsed result as one entry.
 *
 * Every product the model could not match becomes a new product with a null
 * `labelConfirmedAt`, so the library shows it as unverified. The products and
 * the entry are written in one transaction.
 */
export function logParsedEntry(
  database: NutritionDatabase,
  input: SaveParsedEntryInput,
  createId: () => string
): CreatedEntry {
  const { result } = input;
  const entryId = createId();
  const newProducts: NewProductWithEvent[] = [];
  const entryProducts = result.entryProducts.map((parsed, sortOrder) => {
    let productId: string;

    if (parsed.product.kind === 'saved') {
      productId = parsed.product.productId;
    } else {
      productId = createId();
      newProducts.push({
        eventId: createId(),
        product: {
          id: productId,
          userId: input.userId,
          name: parsed.product.name,
          brand: parsed.product.brand ?? null,
          tags: uniqueTags(parsed.product.tags ?? []),
          caloriesKcalPer100g: parsed.product.nutritionPer100g.caloriesKcal,
          proteinGramsPer100g: parsed.product.nutritionPer100g.proteinGrams,
          carbohydrateGramsPer100g:
            parsed.product.nutritionPer100g.carbohydrateGrams,
          fatGramsPer100g: parsed.product.nutritionPer100g.fatGrams,
          method: 'parse',
          labelConfirmedAt: null,
        },
      });
    }

    return {
      id: createId(),
      productId,
      amountGrams: parsed.amountGrams,
      sortOrder,
    };
  });

  return createEntryWithProducts(database, {
    entry: {
      id: entryId,
      userId: input.userId,
      localDate: input.localDate,
      slot: result.slot,
      title: result.title,
      consumedAt: input.consumedAt,
      method: 'parse',
      sourceText: input.sourceText,
      sourceImageUris: input.sourceImageUris,
      parseLogId: input.parseLogId,
    },
    entryProducts,
    newProducts,
  });
}
