import db from "#db/client";

export async function getCuisinesByUserId(id) {
  const sql = `SELECT cuisine.name
       FROM user_cuisines
       JOIN cuisines cuisine ON cuisine.id = user_cuisines.cuisine_id
       WHERE user_cuisines.user_id = $1`;
  const { rows } = await db.query(sql, [id]);
  return rows;
}

export async function createCuisine(name) {
  const sql = `
    INSERT INTO cuisines
    (name)
    VALUES ($1)
    ON CONFLICT (name) DO NOTHING
    RETURNING *
  `;
  const { rows } = await db.query(sql, [name]);
  return rows[0];
}

export async function createUserCuisine(userId, cuisineId) {
  const sql = `
    INSERT INTO user_cuisines
    (user_id, cuisine_id)
    VALUES ($1, $2)
    RETURNING *
  `;
  const { rows } = await db.query(sql, [userId, cuisineId]);
  return rows[0];
}

export async function getAllCuisines() {
  const sql = `SELECT * FROM cuisines`;
  const { rows } = await db.query(sql);
  return rows;
}

export async function resetUserCuisines(userId) {
  const sql = `DELETE FROM user_cuisines
  WHERE user_id = $1;`;
  await db.query(sql, [userId]);
  return;
}

export async function replaceUserCuisines(userId, names) {
  await db.query(`DELETE FROM user_cuisines WHERE user_id = $1`, [userId]);
  if (!names.length) return [];
  const sql = `
    INSERT INTO user_cuisines (user_id, cuisine_id)
    SELECT $1, cuisines.id
    FROM cuisines
    WHERE cuisines.name = ANY($2::text[])
    ON CONFLICT (user_id, cuisine_id) DO NOTHING
    RETURNING *
  `;
  const { rows } = await db.query(sql, [userId, names]);
  return rows;
}
