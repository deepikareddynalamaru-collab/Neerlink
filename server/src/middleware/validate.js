const ApiError = require('../utils/ApiError');

function validate(schemas = {}) {
  return (req, res, next) => {
    try {
      if (schemas.body) {
        const result = schemas.body.safeParse(req.body);
        if (!result.success) {
          const msg = result.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');
          return next(new ApiError(400, msg, result.error.issues));
        }
        req.body = result.data;
      }
      if (schemas.query) {
        const result = schemas.query.safeParse(req.query);
        if (!result.success) {
          const msg = result.error.issues.map((i) => `${i.path.join('.') || 'query'}: ${i.message}`).join('; ');
          return next(new ApiError(400, msg, result.error.issues));
        }
        req.query = result.data;
      }
      if (schemas.params) {
        const result = schemas.params.safeParse(req.params);
        if (!result.success) {
          const msg = result.error.issues.map((i) => `${i.path.join('.') || 'params'}: ${i.message}`).join('; ');
          return next(new ApiError(400, msg, result.error.issues));
        }
        req.params = result.data;
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = validate;
