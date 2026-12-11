import { Router } from 'express';
import { itineraryController } from './itinerary.controller.js';

export const itineraryRoutes = Router();

itineraryRoutes.post('/generate', itineraryController.generate);
itineraryRoutes.post('/replace', itineraryController.replace);
