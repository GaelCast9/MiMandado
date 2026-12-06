import { z } from 'zod';

export const createCatalogProductSchema = z.object({
  name: z
    .string({ required_error: 'El nombre del producto es obligatorio.' })
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres.')
    .max(120, 'Máximo 120 caracteres.'),
  category_id: z.coerce
    .number({ required_error: 'La categoría es obligatoria.' })
    .int()
    .positive('Categoría inválida.'),
  default_unit: z.string().trim().min(1).max(30).default('pza'),
  estimated_price: z
    .union([z.coerce.number().min(0, 'El precio no puede ser negativo.').max(999999), z.null(), z.literal('')])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
  active: z.boolean().optional().default(true),
});

export const updateCatalogProductSchema = createCatalogProductSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'Debes enviar al menos un campo para actualizar.' }
);
