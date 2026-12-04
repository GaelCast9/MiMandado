export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return res.status(400).json({
        ok: false,
        message: errors[0]?.message || 'Datos de entrada inválidos.',
        errors,
      });
    }
    req[source] = parsed.data;
    next();
  };
}
