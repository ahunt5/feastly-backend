import express from "express";
import openai from "#utils/openai";
import rateLimit from "express-rate-limit";
import requireBody from "#middleware/requireBody";
import requireUser from "#middleware/requireUser";
import { getAllergiesByUserId } from "#db/queries/allergies";
import { getCookingPreferencesByUserId } from "#db/queries/cookingPreferences";
import { getCuisinesByUserId } from "#db/queries/cuisines";
import { getComputedDailyTotalByUserAndDate } from "#db/queries/dailyTotals";
import { getNutritionTargetsByUserId } from "#db/queries/nutritionTargets";
import { getRestrictionsByUserId } from "#db/queries/restrictions";

const router = express.Router();
export default router;

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

router.use(requireUser);
router.use(aiLimiter);

router.use((req, res, next) => {
  if (!openai) {
    return res.status(503).json({
      message: "AI features are unavailable until OPENAI_API_KEY is configured.",
    });
  }

  next();
});

function createUpstreamAIError(message) {
  const error = new Error(message);
  error.status = 502;
  return error;
}

function parseOpenAIJson(response, errorMessage) {
  if (
    typeof response.output_text !== "string" ||
    response.output_text.trim() === ""
  ) {
    throw createUpstreamAIError(errorMessage);
  }

  try {
    return JSON.parse(response.output_text);
  } catch {
    throw createUpstreamAIError(errorMessage);
  }
}

function isRecipeSuggestion(item) {
  return (
    item &&
    typeof item === "object" &&
    typeof item.title === "string" &&
    typeof item.description === "string" &&
    typeof item.mealType === "string" &&
    Array.isArray(item.ingredients) &&
    item.ingredients.every((ingredient) => typeof ingredient === "string") &&
    Array.isArray(item.instructions) &&
    item.instructions.every((instruction) => typeof instruction === "string") &&
    item.estimatedNutrition &&
    typeof item.estimatedNutrition === "object" &&
    typeof item.estimatedNutrition.calories === "number" &&
    typeof item.estimatedNutrition.protein === "number" &&
    typeof item.estimatedNutrition.carbs === "number" &&
    typeof item.estimatedNutrition.fat === "number"
  );
}

function isRecipeSuggestionsPayload(payload) {
  return (
    payload &&
    typeof payload === "object" &&
    Array.isArray(payload.suggestions) &&
    payload.suggestions.every(isRecipeSuggestion)
  );
}

function isIngredientEstimatePayload(payload) {
  return (
    payload &&
    typeof payload === "object" &&
    typeof payload.ingredientName === "string" &&
    typeof payload.estimatedCalories === "number" &&
    typeof payload.estimatedProtein === "number" &&
    typeof payload.estimatedCarbs === "number" &&
    typeof payload.estimatedFat === "number"
  );
}

function formatList(items) {
  return items.length ? items.join(", ") : "none";
}

function getTodayKey() {
  return new Date().toISOString().split("T")[0];
}

router.post("/recipe-suggestions", async (req, res) => {
  const { ingredients = [], diets = [] } = req.body;

  if (!Array.isArray(ingredients) || ingredients.length > 3) {
    return res
      .status(400)
      .json({ message: "Ingredients must be an array of up to 3 items." });
  }

  if (
    !ingredients.every(
      (ingredient) =>
        typeof ingredient === "string" && ingredient.trim().length > 0,
    )
  ) {
    return res
      .status(400)
      .json({ message: "Each ingredient must be a non-empty string." });
  }

  if (!Array.isArray(diets)) {
    return res.status(400).json({ message: "Diets must be an array." });
  }

  const userId = req.user.id;
  const today = getTodayKey();
  const [
    nutritionTargets,
    dailyTotal,
    cookingPreferences,
    userAllergies,
    userCuisines,
    savedRestrictions,
  ] = await Promise.all([
    getNutritionTargetsByUserId(userId),
    getComputedDailyTotalByUserAndDate(userId, today),
    getCookingPreferencesByUserId(userId),
    getAllergiesByUserId(userId),
    getCuisinesByUserId(userId),
    getRestrictionsByUserId(userId),
  ]);

  const selectedIngredients = ingredients.map((ingredient) =>
    ingredient.trim(),
  );
  const selectedDiets = diets
    .filter((diet) => typeof diet === "string")
    .map((diet) => diet.trim())
    .filter(Boolean);
  const savedDietNames = savedRestrictions.map(
    (restriction) => restriction.name,
  );
  const allergyNames = userAllergies.map((allergy) => allergy.name);
  const cuisineNames = userCuisines.map((cuisine) => cuisine.name);

  const targets = {
    calories: nutritionTargets?.calories ?? 2000,
    protein: nutritionTargets?.protein ?? 50,
    carbs: nutritionTargets?.carbs ?? 300,
    fat: nutritionTargets?.fat ?? 65,
  };

  const current = {
    calories: dailyTotal?.total_calories ?? 0,
    protein: dailyTotal?.total_protein ?? 0,
    carbs: dailyTotal?.total_carbs ?? 0,
    fat: dailyTotal?.total_fat ?? 0,
  };

  const remaining = {
    calories: Math.max(targets.calories - current.calories, 0),
    protein: Math.max(targets.protein - current.protein, 0),
    carbs: Math.max(targets.carbs - current.carbs, 0),
    fat: Math.max(targets.fat - current.fat, 0),
  };

  const response = await openai.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    input: `
You are Feastly's recipe generator. Generate recipes only as text JSON. Never generate, request, describe, or include an image.

Optional ingredients the user has available: ${formatList(selectedIngredients)}
Diet restrictions selected for this request: ${formatList(selectedDiets)}
Saved diet restrictions for this user: ${formatList(savedDietNames)}
Allergens or forbidden ingredients that must never appear in any recipe: ${formatList(allergyNames)}
Preferred cuisines: ${formatList(cuisineNames)}
Cooking style:
- Serving size: ${cookingPreferences?.serving_size ?? "1"}
- Skill level: ${cookingPreferences?.skill_level ?? "Beginner"}
- Max cook time: ${cookingPreferences?.max_cook_time ?? "Under 30 min"}

Today's nutrition so far:
- Calories: ${current.calories} / ${targets.calories}
- Protein: ${current.protein}g / ${targets.protein}g
- Carbs: ${current.carbs}g / ${targets.carbs}g
- Fat: ${current.fat}g / ${targets.fat}g

Approximate remaining nutrition budget:
- Calories: ${remaining.calories}
- Protein: ${remaining.protein}g
- Carbs: ${remaining.carbs}g
- Fat: ${remaining.fat}g

Suggest 3 meal ideas that fit the restrictions, avoid every allergen, respect the cooking style, and stay reasonably close to the remaining nutrition budget. Include clear cooking instructions.
        `.trim(),
    text: {
      format: {
        type: "json_schema",
        name: "recipe_suggestions",
        strict: true,
        schema: {
          type: "object",
          properties: {
            suggestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  description: { type: "string" },
                  mealType: {
                    type: "string",
                    enum: ["breakfast", "lunch", "dinner", "snack"],
                  },
                  ingredients: {
                    type: "array",
                    items: { type: "string" },
                  },
                  instructions: {
                    type: "array",
                    items: { type: "string" },
                  },
                  estimatedNutrition: {
                    type: "object",
                    properties: {
                      calories: { type: "number" },
                      protein: { type: "number" },
                      carbs: { type: "number" },
                      fat: { type: "number" },
                    },
                    required: ["calories", "protein", "carbs", "fat"],
                    additionalProperties: false,
                  },
                },
                required: [
                  "title",
                  "description",
                  "mealType",
                  "ingredients",
                  "instructions",
                  "estimatedNutrition",
                ],
                additionalProperties: false,
              },
            },
          },
          required: ["suggestions"],
          additionalProperties: false,
        },
      },
    },
  });

  const payload = parseOpenAIJson(
    response,
    "The AI returned an invalid recipe suggestion format.",
  );

  if (!isRecipeSuggestionsPayload(payload)) {
    throw createUpstreamAIError(
      "The AI returned recipe suggestions in an unexpected shape.",
    );
  }

  res.json(payload);
});

router.post(
  "/estimate-ingredient",
  requireBody(["ingredientName"]),
  async (req, res, next) => {
    const { ingredientName } = req.body;

    const response = await openai.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      input: `
Estimate nutrition for this ingredient: ${ingredientName}

Return calories, protein, carbs, and fat for a typical serving.
If uncertain, provide a best estimate.
        `.trim(),
      text: {
        format: {
          type: "json_schema",
          name: "ingredient_estimate",
          strict: true,
          schema: {
            type: "object",
            properties: {
              ingredientName: { type: "string" },
              estimatedCalories: { type: "number" },
              estimatedProtein: { type: "number" },
              estimatedCarbs: { type: "number" },
              estimatedFat: { type: "number" },
            },
            required: [
              "ingredientName",
              "estimatedCalories",
              "estimatedProtein",
              "estimatedCarbs",
              "estimatedFat",
            ],
            additionalProperties: false,
          },
        },
      },
    });

    const estimate = parseOpenAIJson(
      response,
      "The AI returned an invalid ingredient estimate format.",
    );

    if (!isIngredientEstimatePayload(estimate)) {
      throw createUpstreamAIError(
        "The AI returned ingredient estimates in an unexpected shape.",
      );
    }

    res.json(estimate);
  },
);
