import { z } from 'zod';
import { modelChoiceSchema } from '@workspace/shared/schemas/model-catalog';
import {
  nutritionSnapshotSchema,
  slotSchema,
} from '@workspace/shared/schemas/nutrition';

/**
 * The largest base64 photo the parse endpoint accepts, in characters.
 * Roughly 6 MB of image bytes.
 */
export const maxParseImageBase64Length = 8_000_000;

/** The most photos that one parse accepts. */
export const maxParseImages = 4;

/** The largest total of base64 characters over all the photos of one parse. */
const maxParseImagesBase64Length = 16_000_000;

/** Image formats that every supported model provider accepts. */
const parseImageMediaTypeValues = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;
const parseImageMediaTypeSchema = z.enum(parseImageMediaTypeValues);

export const parseImageSchema = z.object({
  mediaType: parseImageMediaTypeSchema,
  base64: z.string().min(1).max(maxParseImageBase64Length),
});

/** One saved product that the model can match. */
export const parseCandidateProductSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  brand: z.string().nullable().optional(),
  /** Other names of the product, which help the model match it. */
  tags: z.array(z.string()).optional(),
  nutritionPer100g: nutritionSnapshotSchema,
});

/** The local wall-clock time on the device, used to place the entry in a slot. */
export const parseLocalTimeSchema = z.object({
  hour: z.number().int().min(0).max(23),
  minute: z.number().int().min(0).max(59),
});

/**
 * The photos of one parse, in the order that the user added them. When there
 * are no photos, the field is absent and not an empty list.
 */
const parseImagesSchema = z
  .array(parseImageSchema)
  .min(1)
  .max(maxParseImages)
  .refine(
    images =>
      images.reduce((total, image) => total + image.base64.length, 0) <=
      maxParseImagesBase64Length,
    { message: 'The photos are too large together' }
  );

/**
 * The input of one parse. At least one of `text` and `images` must be present;
 * `parseRequestSchema` enforces that.
 *
 * `model` is the model that the user chose on the AI setup screen. When it is
 * absent, the server uses its own default model and key.
 *
 * `shareMeals` is the consent of the user to store the content of this parse.
 * When it is absent, the user did not give consent.
 */
export const parseRequestSchema = z
  .object({
    text: z.string().trim().min(1).max(2000).optional(),
    images: parseImagesSchema.optional(),
    candidates: z.array(parseCandidateProductSchema).max(50),
    localTime: parseLocalTimeSchema,
    model: modelChoiceSchema.optional(),
    shareMeals: z.boolean().optional(),
  })
  .refine(input => input.text !== undefined || input.images !== undefined, {
    message: 'A parse needs text, photos, or both',
  });

/** A product the model matched to one the user already saved. */
export const parsedSavedProductSchema = z.object({
  kind: z.enum(['saved']),
  productId: z.string().min(1),
});

/** A product the model could not match, with the nutrition it believes applies. */
export const parsedNewProductSchema = z.object({
  kind: z.enum(['new']),
  name: z.string().min(1).max(200),
  brand: z.string().max(200).nullable().optional(),
  /** Other names that find the product in a search. See `products.tags` on the device. */
  tags: z.array(z.string().max(100)).max(20).optional(),
  nutritionPer100g: nutritionSnapshotSchema,
});

export const parsedProductSchema = z.union([
  parsedSavedProductSchema,
  parsedNewProductSchema,
]);

/**
 * One product in the parsed entry, with the amount eaten.
 *
 * `confidence` runs from 0 to 1 and covers both the product choice and the
 * amount. It is the model's own estimate, so treat it as a ranking signal
 * rather than a probability.
 */
export const parsedEntryProductSchema = z.object({
  product: parsedProductSchema,
  amountGrams: z.number().finite().positive().max(10_000),
  confidence: z.number().min(0).max(1),
});

/**
 * What the model returns. This shape is also the JSON schema handed to the
 * provider, so every field must be describable to a model.
 *
 * `isBestGuess` marks a parse with an uncertain food or amount, and
 * `bestGuessReason` says why. `summary` says what the model read.
 */
export const parseResultSchema = z.object({
  title: z.string().min(1).max(200),
  summary: z.string().min(1).max(500),
  slot: slotSchema.optional(),
  entryProducts: z.array(parsedEntryProductSchema).min(1).max(20),
  isBestGuess: z.boolean(),
  bestGuessReason: z.string().max(300).nullable().optional(),
});
