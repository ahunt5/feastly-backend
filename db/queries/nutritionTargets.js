import db from "#db/client";

export async function getNutritionTargetsByUserId(id) {
  const sql = `SELECT calories, protein, carbs, fat, cholesterol, fiber, sodium
       FROM nutrition_targets
       WHERE user_id = $1`;
  const {
    rows: [user],
  } = await db.query(sql, [id]);
  return user;
}

export async function createNutritionTargets(
  userId,
  calories,
  protein,
  carbs,
  fat,
  cholesterol,
  fiber,
  sodium,
) {
  const sql = `
    INSERT INTO nutrition_targets
    (user_id, calories, protein, carbs, fat, cholesterol, fiber, sodium)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *
  `;
  const { rows } = await db.query(sql, [
    userId,
    calories,
    protein,
    carbs,
    fat,
    cholesterol,
    fiber,
    sodium,
  ]);
  return rows[0];
}

export async function upsertNutritionTargets(
  userId,
  { calories, protein, carbs, fat },
) {
  const sql = `
    INSERT INTO nutrition_targets (user_id, calories, protein, carbs, fat)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (user_id) DO UPDATE SET
      calories = EXCLUDED.calories,
      protein  = EXCLUDED.protein,
      carbs    = EXCLUDED.carbs,
      fat      = EXCLUDED.fat
    RETURNING *
  `;
  const { rows } = await db.query(sql, [userId, calories, protein, carbs, fat]);
  return rows[0];
}

export async function deleteUserNutritionTargets(userId) {
  const sql = `
  DELETE FROM nutrition_targets 
  WHERE user_id = $1
  `;
  await db.query(sql, [userId]);
  return;
}
