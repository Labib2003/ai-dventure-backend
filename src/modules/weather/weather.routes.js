import { Router } from 'express';
import { weatherController } from './weather.controller.js';

export const weatherRoutes = Router();

weatherRoutes.get('/', weatherController.get);
