import { Router } from 'express';
import { restaurantController } from './restaurant.controller.js';
import { requireAuth } from '../../middleware/requireAuth.js';

export const restaurantRoutes = Router();

restaurantRoutes.get('/', restaurantController.getAll);
restaurantRoutes.get('/:id', restaurantController.getById);
restaurantRoutes.post('/', requireAuth, restaurantController.create);
restaurantRoutes.put('/:id', requireAuth, restaurantController.update);
restaurantRoutes.delete('/:id', requireAuth, restaurantController.delete);
