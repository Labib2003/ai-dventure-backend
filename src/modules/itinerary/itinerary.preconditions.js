import db from '../../config/database.js';
import { cities, travelConnectors, hotels, attractions, restaurants } from '../../db/schema/index.js';
import { eq, and, or } from 'drizzle-orm';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Checks everything a generate request needs to even be attemptable,
 * BEFORE any SSE stream opens: both cities must exist, a direct (direction-
 * agnostic) travelConnector must link them, and the destination city must
 * have at least one hotel, one attraction, and one restaurant. Any failure
 * throws an ApiError, which the controller lets flow to the normal 400/404
 * JSON error path -- no `text/event-stream` response is ever started for a
 * request that can't succeed.
 * @param {{startCityId: string, destinationCityId: string}} params
 * @returns {Promise<{startCity: object, destinationCity: object, travelConnector: object}>}
 */
export async function checkPreconditions({ startCityId, destinationCityId }) {
  const [startCity] = await db.select().from(cities).where(eq(cities.id, startCityId)).limit(1);
  if (!startCity) throw new ApiError(404, 'Start city not found');

  const [destinationCity] = await db.select().from(cities).where(eq(cities.id, destinationCityId)).limit(1);
  if (!destinationCity) throw new ApiError(404, 'Destination city not found');

  const [connector] = await db
    .select()
    .from(travelConnectors)
    .where(
      or(
        and(eq(travelConnectors.city1Id, startCityId), eq(travelConnectors.city2Id, destinationCityId)),
        and(eq(travelConnectors.city1Id, destinationCityId), eq(travelConnectors.city2Id, startCityId)),
      ),
    )
    .limit(1);
  if (!connector) throw new ApiError(404, 'No direct travel connector exists between these cities');

  const [hotelRows, attractionRows, restaurantRows] = await Promise.all([
    db.select({ id: hotels.id }).from(hotels).where(eq(hotels.cityId, destinationCityId)).limit(1),
    db.select({ id: attractions.id }).from(attractions).where(eq(attractions.cityId, destinationCityId)).limit(1),
    db.select({ id: restaurants.id }).from(restaurants).where(eq(restaurants.cityId, destinationCityId)).limit(1),
  ]);
  if (hotelRows.length === 0) throw new ApiError(400, 'Destination city has no hotels available');
  if (attractionRows.length === 0) throw new ApiError(400, 'Destination city has no attractions available');
  if (restaurantRows.length === 0) throw new ApiError(400, 'Destination city has no restaurants available');

  return { startCity, destinationCity, travelConnector: connector };
}
