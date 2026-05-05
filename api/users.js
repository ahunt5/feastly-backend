import express from "express";
const router = express.Router();
export default router;

import {
  createUser,
  getUserByEmailAndPassword,
  getUserById,
} from "#db/queries/users";

import { upsertCookingPreferences } from "#db/queries/cookingPreferences";
import { upsertNutritionTargets } from "#db/queries/nutritionTargets";
import { replaceUserAllergens } from "#db/queries/allergies";
import { replaceUserCuisines } from "#db/queries/cuisines";
import { replaceUserRestrictions } from "#db/queries/restrictions";
import { getNutritionTargetsByUserId } from "#db/queries/nutritionTargets";
import requireBody from "#middleware/requireBody";
import { createToken } from "#utils/jwt";
import { getCookingPreferencesByUserId } from "#db/queries/cookingPreferences";
import { getAllergiesByUserId } from "#db/queries/allergies";
import { getCuisinesByUserId } from "#db/queries/cuisines";
import { getRestrictionsByUserId } from "#db/queries/restrictions";

router.get("/me", async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const user = { ...req.user };
  delete user.password;

  res.status(200).json(user);
});
/**
 * @route POST /api/users/register
 * @description Register a new user and return a JWT token
 *
 * @param {Object} req.body
 * @param {string} req.body.email - User email
 * @param {string} req.body.password - User password
 *
 * @returns {Object} 201 - { token: string }
 * @returns {Object} 400 - Missing required fields
 * @returns {Object} 409 - Email already exists
 */
router.post(
  "/register",
  requireBody(["email", "password"]),
  async (req, res) => {
    const { email, password } = req.body;
    const user = await createUser(email, password);

    const token = createToken({ id: user.id });
    res.status(201).json({ token });
  },
);

/**
 * @route POST /api/users/login
 * @description Authenticate a user and return a JWT token
 *
 * @param {Object} req.body
 * @param {string} req.body.email - User email
 * @param {string} req.body.password - User password
 *
 * @returns {Object} 200 - { token: string }
 * @returns {Object} 401 - Invalid credentials
 */
router.post(
  "/login",
  requireBody(["email", "password"]),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      const user = await getUserByEmailAndPassword(email, password);

      if (!user) {
        return res.status(401).json({ message: "Invalid email or password." });
      }

      const token = createToken({ id: user.id });

      res.status(200).json({ token });
    } catch (error) {
      next(error);
    }
  },
);

/**
 * @route GET /api/users/:id
 * @description Get a user by ID
 *
 * @param {Object} req.params
 * @param {number} req.params.id - User ID
 *
 * @returns {Object} 200 - User object (without password)
 * @returns {Object} 400 - Invalid ID
 * @returns {Object} 404 - User not found
 */

router.param("id", async (req, res, next, id) => {
  if (!req.user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const userId = Number(id);

  if (!userId) {
    return res.status(400).json({ message: "Invalid user ID." });
  }

  if (userId !== req.user.id) {
    return res.status(403).json({ error: "Forbidden" });
  }

  req.userId = userId;
  next();
});

// Assumes your auth middleware attaches the decoded JWT payload to req.user
// and is applied to this router in your main app file, e.g.:
//   app.use("/api/users", authMiddleware, preferencesRouter);

// =========================================================
// GET /api/users/:id/nutrition-targets
// =========================================================
router.get("/:id/nutrition-targets", async (req, res) => {
  const nutritionTargets = await getNutritionTargetsByUserId(req.userId);
  res.json(nutritionTargets);
});

// =========================================================
// GET /api/users/:id/cooking-preferences
// =========================================================
router.get("/:id/cooking-preferences", async (req, res) => {
  const cookingPreferences = await getCookingPreferencesByUserId(req.userId);
  res.json(cookingPreferences);
});

// =========================================================
// GET /api/users/:id/restrictions
// =========================================================
router.get("/:id/restrictions", async (req, res) => {
  const restrictions = await getRestrictionsByUserId(req.userId);
  res.json(restrictions.map((restriction) => restriction.name));
});

// =========================================================
// GET /api/users/:id/allergens
// =========================================================
router.get("/:id/allergens", async (req, res) => {
  const allergies = await getAllergiesByUserId(req.userId);
  res.json(allergies.map((allergy) => allergy.name));
});

// =========================================================
// GET /api/users/:id/cuisines
// =========================================================

router.get("/:id/cuisines", async (req, res) => {
  const cuisines = await getCuisinesByUserId(req.userId);
  res.json(cuisines.map((c) => c.name));
});

// ── Nutrition targets ──────────────────────────────────────────────────────
router.put("/:id/nutrition-targets", async (req, res) => {
  try {
    const result = await upsertNutritionTargets(req.params.id, req.body);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update nutrition targets." });
  }
});

// ── Cooking preferences ────────────────────────────────────────────────────
router.put("/:id/cooking-preferences", async (req, res) => {
  try {
    const result = await upsertCookingPreferences(req.params.id, req.body);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update cooking preferences." });
  }
});

// ── Restrictions ───────────────────────────────────────────────────────────
router.put("/:id/restrictions", async (req, res) => {
  try {
    const result = await replaceUserRestrictions(req.params.id, req.body);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update restrictions." });
  }
});

// ── Allergens ──────────────────────────────────────────────────────────────
router.put("/:id/allergens", async (req, res) => {
  try {
    const result = await replaceUserAllergens(req.params.id, req.body);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update allergens." });
  }
});

// ── Cuisines ───────────────────────────────────────────────────────────────
router.put("/:id/cuisines", async (req, res) => {
  try {
    const result = await replaceUserCuisines(req.params.id, req.body);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update cuisines." });
  }
});

router.get("/:id", async (req, res, next) => {
  const user = await getUserById(req.userId);
  // Handle not found
  if (!user) {
    return res.status(404).json({ message: "User not found." });
  }

  // Remove sensitive data
  delete user.password;

  res.status(200).json(user);
});
