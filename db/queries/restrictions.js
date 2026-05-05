import db from "#db/client";

export async function getRestrictionsByUserId(id) {
  const sql = `
      SELECT diet.name
       FROM user_diets
       JOIN diets diet ON diet.id = user_diets.diet_id
       WHERE user_diets.user_id = $1`;
  const { rows } = await db.query(sql, [id]);
  return rows;
}

export async function createRestriction(userId, dietId) {
  const sql = `
    INSERT INTO user_diets
    (user_id, diet_id)
    VALUES ($1, $2)
    RETURNING *
  `;
  const { rows } = await db.query(sql, [userId, dietId]);
  return rows[0];
}
export async function deleteUserRestriction(userId) {
  const sql = `DELETE FROM user_diets
  WHERE user_id = $1`;
  await db.query(sql, [userId]);
  return;
}

export async function replaceUserRestrictions(userId, names) {
  await db.query(`DELETE FROM user_diets WHERE user_id = $1`, [userId]);
  if (!names.length) return [];
  const sql = `
    INSERT INTO user_diets (user_id, diet_id)
    SELECT $1, diets.id
    FROM diets
    WHERE diets.name = ANY($2::text[])
    ON CONFLICT (user_id, diet_id) DO NOTHING
    RETURNING *
  `;
  const { rows } = await db.query(sql, [userId, names]);
  return rows;
}
