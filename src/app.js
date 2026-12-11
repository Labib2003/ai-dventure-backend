import express from 'express';
import cors from 'cors';
import { config } from 'dotenv';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { cityRoutes } from './modules/cities/city.routes.js';
import { travelConnectorRoutes } from './modules/travelConnectors/travelConnector.routes.js';
import { hotelRoutes } from './modules/hotels/hotel.routes.js';
import { attractionRoutes } from './modules/attractions/attraction.routes.js';
import { attractionConnectorRoutes } from './modules/attractionConnectors/attractionConnector.routes.js';
import { restaurantRoutes } from './modules/restaurants/restaurant.routes.js';
import { restaurantConnectorRoutes } from './modules/restaurantConnectors/restaurantConnector.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { itineraryRoutes } from './modules/itinerary/itinerary.routes.js';
import { weatherRoutes } from './modules/weather/weather.routes.js';

config();

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/cities', cityRoutes);
app.use('/api/travel-connectors', travelConnectorRoutes);
app.use('/api/hotels', hotelRoutes);
app.use('/api/attractions', attractionRoutes);
app.use('/api/attraction-connectors', attractionConnectorRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/restaurant-connectors', restaurantConnectorRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/itinerary', itineraryRoutes);
app.use('/api/weather', weatherRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
