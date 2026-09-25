import { Router } from 'express';
import { attractionController } from './attraction.controller.js';
import { requireAuth } from '../../middleware/requireAuth.js';

export const attractionRoutes = Router();

attractionRoutes.get('/', attractionController.getAll);
attractionRoutes.get('/:id', attractionController.getById);
attractionRoutes.post('/', requireAuth, attractionController.create);
attractionRoutes.put('/:id', requireAuth, attractionController.update);
attractionRoutes.delete('/:id', requireAuth, attractionController.delete);
