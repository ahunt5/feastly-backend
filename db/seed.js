import db from "#db/client";
import { faker } from "@faker-js/faker";

import {
  INGREDIENT_LIST,
  DIETS,
  ALLERGIES,
  MEAL_TYPES,
  CUISINES,
} from "#db/data";

import { createUser, getAllUsers } from "#db/queries/users";
import { createIngredient, getAllIngredients } from "#db/queries/ingredients";
import { createDiet, getAllDiets } from "#db/queries/diets";
import { createAllergy, getAllAllergies } from "#db/queries/allergies";
import { createMeal, getAllMeals } from "#db/queries/meals";
import {
  addMealIngredient,
  getAllMealIngredients,
} from "#db/queries/mealIngredients";
import { createCookingPreferences } from "#db/queries/cookingPreferences";
import { createNutritionTargets } from "#db/queries/nutritionTargets";
import {
  createUserCuisine,
  createCuisine,
  getAllCuisines,
} from "#db/queries/cuisines";
import { createRestriction } from "#db/queries/restrictions";
import { createUserAllergy } from "#db/queries/allergies";

const SERVING_SIZES = ["1", "2", "3", "4", "5+"];
const SKILL_LEVELS = ["Beginner", "Intermediate", "Advanced", "Pro Chef"];
const COOK_TIMES = ["Under 15 min", "Under 30 min", "Under 1 hour", "No limit"];

await db.connect();
await seed();
await db.end();
console.log("🌱 Database seeded.");

async function seed() {
  // create 20 users
  for (let i = 0; i < 20; i++) {
    const email = faker.internet.email();
    const password = faker.internet.password();
    console.log(`EMAIL: ${email} PASSWORD ` + password);
    await createUser(email, password);
  }
  const users = await getAllUsers();
  console.log("Users in database");
  console.table(users);

  // create ingredients
  for (const ingredient of INGREDIENT_LIST) {
    const { name, calories, protein, carbs, fat } = ingredient;
    await createIngredient(name, calories, protein, carbs, fat);
  }
  const ingredients = await getAllIngredients();
  console.log("Ingredients in database:");
  console.table(ingredients);

  // create diets
  for (const diet of DIETS) {
    await createDiet(diet.name);
  }
  const diets = await getAllDiets();
  console.log("Diets in database:");
  console.table(diets);

  // create allergies
  for (const allergy of ALLERGIES) {
    await createAllergy(allergy.name);
  }
  const allergies = await getAllAllergies();
  console.log("Allergies in database:");
  console.table(allergies);

  // create cuisines
  for (const cuisine of CUISINES) {
    await createCuisine(cuisine.name);
  }
  const cuisines = await getAllCuisines();
  console.log("Cuisines in database:");
  console.table(cuisines);

  // create preferences for each user
  for (const user of users) {
    // cooking preferences
    await createCookingPreferences(
      user.id,
      SERVING_SIZES[Math.floor(Math.random() * SERVING_SIZES.length)],
      SKILL_LEVELS[Math.floor(Math.random() * SKILL_LEVELS.length)],
      COOK_TIMES[Math.floor(Math.random() * COOK_TIMES.length)],
    );

    // nutrition targets
    await createNutritionTargets(
      user.id,
      faker.number.int({ min: 1500, max: 3500 }),
      faker.number.int({ min: 50, max: 250 }),
      faker.number.int({ min: 100, max: 400 }),
      faker.number.int({ min: 30, max: 150 }),
      faker.number.int({ min: 100, max: 300 }),
      faker.number.int({ min: 15, max: 40 }),
      faker.number.int({ min: 1000, max: 3000 }),
    );

    // 3 random cuisines per user
    const shuffledCuisines = [...cuisines]
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    for (const cuisine of shuffledCuisines) {
      await createUserCuisine(user.id, cuisine.id);
    }

    // 2 random diets per user
    const shuffledDiets = [...diets]
      .sort(() => Math.random() - 0.5)
      .slice(0, 2);
    for (const diet of shuffledDiets) {
      await createRestriction(user.id, diet.id);
    }

    // 2 random allergies per user
    const shuffledAllergies = [...allergies]
      .sort(() => Math.random() - 0.5)
      .slice(0, 2);
    for (const allergy of shuffledAllergies) {
      await createUserAllergy(user.id, allergy.id);
    }

    // 5 meals per user
    for (let i = 0; i < 5; i++) {
      const randomMealTypeIndex = Math.floor(Math.random() * MEAL_TYPES.length);
      await createMeal(
        user.id,
        faker.date.recent(),
        MEAL_TYPES[randomMealTypeIndex],
        faker.food.dish(),
      );
    }
  }

  let meals = await getAllMeals();
  console.log("Meals in database:");
  console.table(meals);

  // add 3 ingredients to each meal
  for (const meal of meals) {
    for (let i = 0; i < 3; i++) {
      const randomIngredientId = Math.floor(
        Math.random() * INGREDIENT_LIST.length + 1,
      );
      await addMealIngredient(meal.id, randomIngredientId, 1);
    }
  }

  const mealIngredients = await getAllMealIngredients();
  console.log("Meal Ingredients in database:");
  console.table(mealIngredients);

  meals = await getAllMeals();
  console.table(meals);
}
