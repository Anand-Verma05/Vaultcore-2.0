// validate({ headers, body, params, query }) -> middleware.
// Parses each part with its zod schema and stores the parsed result in req.valid.
// Controllers read ONLY from req.valid (Express 5 makes req.query read-only anyway).
// On failure zod throws a ZodError, which Express 5 forwards to errorHandler.
// Note: Node lowercases header names, so schemas use e.g. 'idempotency-key'.
function validate(schemas) {
  return (req, res, next) => {
    req.valid = {};

    for (const part of ['headers', 'body', 'params', 'query']) {
      if (schemas[part]) {
        req.valid[part] = schemas[part].parse(req[part] ?? {});
      }
    }

    next();
  };
}

module.exports = validate;
