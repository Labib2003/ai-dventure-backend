import { Router } from 'express';
import { attractionConnectorController } from './attractionConnector.controller.js';
import { requireAuth } from '../../middleware/requireAuth.js';

export const attractionConnectorRoutes = Router();

attractionConnectorRoutes.get('/', attractionConnectorController.getAll);
attractionConnectorRoutes.get('/:id', attractionConnectorController.getById);
attractionConnectorRoutes.post('/', requireAuth, attractionConnectorController.create);
attractionConnectorRoutes.put('/:id', requireAuth, attractionConnectorController.update);
attractionConnectorRoutes.delete('/:id', requireAuth, attractionConnectorController.delete);
