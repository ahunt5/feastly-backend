import express from "express";
const router = express.Router();
export default router;

import {
  DIETS,
  ALLERGIES,
  CUISINES,
  SERVING_SIZES,
  SKILL_LEVELS,
  COOK_TIMES,
} from "#db/data";

router.get("/", async (req, res) => {
  res.send({ diets: DIETS, allergies: ALLERGIES, cuisines: CUISINES });
});
router.get("/diets", async (req, res) => {
  res.send(DIETS);
});

router.get("/allergies", async (req, res) => {
  res.send(ALLERGIES);
});

router.get("/cuisines", async (req, res) => {
  res.send(CUISINES);
});
router.get("/skill-level", async (req, res) => {
  res.send(SKILL_LEVELS);
});
router.get("/serving-sizes", async (req, res) => {
  res.send(SERVING_SIZES);
});
router.get("/cook-times", async (req, res) => {
  res.send(COOK_TIMES);
});
