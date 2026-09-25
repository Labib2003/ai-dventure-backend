import { restaurantConnectorService } from './restaurantConnector.service.js';

export const restaurantConnectorController = {
  async getAll(req, res, next) {
    try {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
      const search = req.query.search || undefined;
      const mode = req.query.mode || undefined;

      const [data, total] = await Promise.all([
        restaurantConnectorService.getAll({ page, limit, search, mode }),
        restaurantConnectorService.getAllCount({ search, mode }),
      ]);

      res.json({
        data: data.map(restaurantConnectorService.formatResponse),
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
      const connector = await restaurantConnectorService.getById(req.params.id);
      if (!connector) return res.status(404).json({ error: 'Restaurant connector not found' });
      res.json(restaurantConnectorService.formatResponse(connector));
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      const { hotelId, restaurantId, mode, time } = req.body;
      if (!hotelId || !restaurantId || !mode || time === undefined) {
        return res.status(400).json({ error: 'hotelId, restaurantId, mode, and time are required' });
      }
      const connector = await restaurantConnectorService.create({ hotelId, restaurantId, mode, time });
      res.status(201).json(restaurantConnectorService.formatResponse(connector));
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      const updated = await restaurantConnectorService.update(req.params.id, req.body);
      if (!updated) return res.status(404).json({ error: 'Restaurant connector not found' });
      res.json(restaurantConnectorService.formatResponse(updated));
    } catch (err) {
      next(err);
    }
  },

  async delete(req, res, next) {
    try {
      const deleted = await restaurantConnectorService.delete(req.params.id);
      if (!deleted) return res.status(404).json({ error: 'Restaurant connector not found' });
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
};
