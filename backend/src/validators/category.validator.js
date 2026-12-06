import { z } from 'zod';

const hexColorRegex = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export const createCategorySchema = z.object({
  name: z
    .string({ required_error: 'El nombre de la categoría es obligatorio.' })
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres.')
    .max(80, 'Máximo 80 caracteres.'),
  icon: z.string().trim().min(1).max(16).default('🛒'),
  color: z
    .string()
    .trim()
    .regex(hexColorRegex, 'Color hexadecimal inválido (ej. #16a34a).')
    .default('#16a34a'),
  aisle_order: z.coerce.number().int().min(1).max(999).default(10),
  active: z.boolean().optional().default(true),
});

export const updateCategorySchema = createCategorySchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'Debes enviar al menos un campo para actualizar.' }
);
