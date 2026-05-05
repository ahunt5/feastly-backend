import db from "#db/client";

export async function getCookingPreferencesByUserId(id) {
  const { rows } = await db.query(
    `SELECT serving_size, skill_level, max_cook_time
       FROM cooking_preferences
       WHERE user_id = $1`,
    [id],
  );
  return rows[0];
}

export async function createCookingPreferences(
  userId,
  servingSize,
  skillLevel,
  maxCookTime,
) {
  const sql = `INSERT INTO cooking_preferences
  (user_id, serving_size, skill_level, max_cook_time)
   VALUES ($1, $2, $3, $4)
   RETURNING *
  `;
  const { rows } = await db.query(sql, [
    userId,
    servingSize,
    skillLevel,
    maxCookTime,
  ]);
  return rows[0];
}

export async function resetUserCookingPreferences(userId) {
  const sql = `
  DELETE FROM cooking_preferences
  WHERE user_id = $1;
  `;
  await db.query(sql, [userId]);
  return;
}

export async function upsertCookingPreferences(
  userId,
  { serving_size, skill_level, max_cook_time },
) {
  const sql = `
    INSERT INTO cooking_preferences (user_id, serving_size, skill_level, max_cook_time)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (user_id) DO UPDATE SET
      serving_size  = EXCLUDED.serving_size,
      skill_level   = EXCLUDED.skill_level,
      max_cook_time = EXCLUDED.max_cook_time
    RETURNING *
  `;
  const { rows } = await db.query(sql, [
    userId,
    serving_size,
    skill_level,
    max_cook_time,
  ]);
  return rows[0];
}
