import type { Pool } from "mysql2/promise";
import { readRecommendations, RECOMMENDATION_LIMIT } from "../ai/outfitDiversity.js";
import { getUserData } from "./userData.js";

export async function getRecommendations(pool: Pool, email: string): Promise<string[][]> {
  return readRecommendations(await getUserData(pool, email, "outfitRecommendations"));
}

export async function recordRecommendation(pool: Pool, email: string, ids: string[]) {
  const outfit = JSON.stringify(ids);
  await pool.query(
    `INSERT INTO user_data (email, kind, payload)
     VALUES (?, 'outfitRecommendations', JSON_ARRAY(CAST(? AS JSON)))
     ON DUPLICATE KEY UPDATE
       payload = JSON_ARRAY_APPEND(
         IF(JSON_LENGTH(payload) >= ?, JSON_REMOVE(payload, '$[0]'), payload),
         '$', CAST(? AS JSON)
       ),
       updated_at = CURRENT_TIMESTAMP`,
    [email, outfit, RECOMMENDATION_LIMIT, outfit],
  );
}
