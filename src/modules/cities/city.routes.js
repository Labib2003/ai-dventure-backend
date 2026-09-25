import { Router } from 'express';
import { cityController } from './city.controller.js';
import { requireAuth } from '../../middleware/requireAuth.js';

export const cityRoutes = Router();

cityRoutes.get('/search', cityController.search);
cityRoutes.get('/', cityController.getAll);
cityRoutes.get('/:id', cityController.getById);
cityRoutes.post('/', requireAuth, cityController.create);
cityRoutes.put('/:id', requireAuth, cityController.update);
cityRoutes.delete('/:id', requireAuth, cityController.delete);
