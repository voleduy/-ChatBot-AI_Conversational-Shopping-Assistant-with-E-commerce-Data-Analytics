'use strict';

/**
 * Builds a mongoose pagination result.
 * @param {object} model   - Mongoose model
 * @param {object} query   - filter object
 * @param {object} options - { page, limit, sort, populate, select }
 * @returns {{ docs, meta: { totalDocs, totalPages, page, limit, hasNextPage, hasPrevPage } }}
 */
const paginate = async (model, query = {}, options = {}) => {
  const page  = Math.max(parseInt(options.page)  || 1, 1);
  const limit = Math.min(parseInt(options.limit) || 10, 100);
  const skip  = (page - 1) * limit;
  const sort  = options.sort || { created_at: -1 };

  if (process.env.NODE_ENV !== 'production') {
    console.log(`[DB] ${model.modelName}.find`, JSON.stringify(query), `page=${page} limit=${limit}`);
  }

  let q = model.find(query).sort(sort).skip(skip).limit(limit);

  if (options.select)   q = q.select(options.select);
  if (options.populate) q = q.populate(options.populate);

  const [docs, totalDocs] = await Promise.all([q.lean(), model.countDocuments(query)]);

  const totalPages = Math.ceil(totalDocs / limit);

  return {
    docs,
    meta: {
      totalDocs,
      totalPages,
      page,          // use `page` (matches frontend expectation)
      currentPage: page, // keep alias for backward-compat
      limit,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};

module.exports = { paginate };
