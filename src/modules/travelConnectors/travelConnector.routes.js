import { Router } from 'express';
import { travelConnectorController } from './travelConnector.controller.js';
import { requireAuth } from '../../middleware/requireAuth.js';

export const travelConnectorRoutes = Router();

travelConnectorRoutes.get('/', travelConnectorController.getAll);
travelConnectorRoutes.get('/:id', travelConnectorController.getById);
travelConnectorRoutes.post('/', requireAuth, travelConnectorController.create);
travelConnectorRoutes.put('/:id', requireAuth, travelConnectorController.update);
travelConnectorRoutes.delete('/:id', requireAuth, travelConnectorController.delete);
