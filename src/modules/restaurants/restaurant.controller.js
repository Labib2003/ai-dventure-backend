import { restaurantService } from './restaurant.service.js';
import { assertValidTags } from '../../constants/visitTags.js';
import { assertOptionalCoords } from '../../utils/coords.js';

export const restaurantController = {
  async getAll(req, res, next) {
    try {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
      const search = req.query.search || undefined;
      const priceTier = req.query.priceTier || undefined;

      const [data, total] = await Promise.all([
        restaurantService.getAll({ page, limit, search, priceTier }),
        restaurantService.getAllCount({ search, priceTier }),
      ]);

      res.json({
        data: data.map(restaurantService.formatResponse),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async getById(req, res, next) {
    try {
      const restaurant = await restaurantService.getById(req.params.id);
      if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });
      res.json(restaurantService.formatResponse(restaurant));
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      const { cityId, name, description, priceTier, rating, openingHours, imageUrl, lat, long, suggestedFor, notSuggestedFor } = req.body;
      if (!cityId || !name || !description || !priceTier || rating === undefined || !openingHours || !imageUrl) {
        return res.status(400).json({ error: 'cityId, name, description, priceTier, rating, openingHours, and imageUrl are required' });
      }
      assertValidTags(suggestedFor, 'suggestedFor');
      assertValidTags(notSuggestedFor, 'notSuggestedFor');
      assertOptionalCoords({ lat, long });
      const restaurant = await restaurantService.create({
        cityId, name, description, priceTier, rating, openingHours, imageUrl, lat, long, suggestedFor, notSuggestedFor,
      });
      res.status(201).json(restaurantService.formatResponse(restaurant));
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      assertValidTags(req.body.suggestedFor, 'suggestedFor');
      assertValidTags(req.body.notSuggestedFor, 'notSuggestedFor');
      assertOptionalCoords(req.body);
      const updated = await restaurantService.update(req.params.id, req.body);
      if (!updated) return res.status(404).json({ error: 'Restaurant not found' });
      res.json(restaurantService.formatResponse(updated));
    } catch (err) {
      next(err);
    }
  },

  async delete(req, res, next) {
    try {
      const deleted = await restaurantService.delete(req.params.id);
      if (!deleted) return res.status(404).json({ error: 'Restaurant not found' });
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
};
