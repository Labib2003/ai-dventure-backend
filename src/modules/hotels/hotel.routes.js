import { Router } from 'express';
import { hotelController } from './hotel.controller.js';
import { requireAuth } from '../../middleware/requireAuth.js';

export const hotelRoutes = Router();

hotelRoutes.get('/', hotelController.getAll);
hotelRoutes.get('/:id', hotelController.getById);
hotelRoutes.post('/', requireAuth, hotelController.create);
hotelRoutes.put('/:id', requireAuth, hotelController.update);
hotelRoutes.delete('/:id', requireAuth, hotelController.delete);
