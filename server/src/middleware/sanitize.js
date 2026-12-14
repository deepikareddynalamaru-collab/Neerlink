function cleanObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(cleanObject);
  }
  const cleaned = {};
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      continue;
    }
    cleaned[key] = cleanObject(obj[key]);
  }
  return cleaned;
}

function mongoSanitize(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = cleanObject(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = cleanObject(req.params);
  }
  if (req.query && typeof req.query === 'object') {
    const cleanedQuery = cleanObject(req.query);
    for (const k of Object.keys(req.query)) {
      if (!(k in cleanedQuery)) {
        delete req.query[k];
      } else {
        req.query[k] = cleanedQuery[k];
      }
    }
  }
  next();
}

module.exports = mongoSanitize;
