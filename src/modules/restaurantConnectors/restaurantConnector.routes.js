import { Router } from 'express';
import { restaurantConnectorController } from './restaurantConnector.controller.js';
import { requireAuth } from '../../middleware/requireAuth.js';

export const restaurantConnectorRoutes = Router();

restaurantConnectorRoutes.get('/', restaurantConnectorController.getAll);
restaurantConnectorRoutes.get('/:id', restaurantConnectorController.getById);
restaurantConnectorRoutes.post('/', requireAuth, restaurantConnectorController.create);
restaurantConnectorRoutes.put('/:id', requireAuth, restaurantConnectorController.update);
restaurantConnectorRoutes.delete('/:id', requireAuth, restaurantConnectorController.delete);
