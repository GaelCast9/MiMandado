import { z } from 'zod';

export const createListSchema = z.object({
  client_id: z.string().trim().max(64).optional(),
  name: z
    .string({ required_error: 'El nombre de la lista es obligatorio.' })
    .trim()
    .min(1, 'El nombre de la lista es obligatorio.')
    .max(120, 'Máximo 120 caracteres.'),
  description: z.string().trim().max(255).optional().default(''),
});

export const updateListSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(255).optional(),
    is_archived: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Debes enviar al menos un campo para actualizar.',
  });

export const createItemSchema = z.object({
  client_id: z.string().trim().max(64).optional(),
  category_id: z.coerce
    .number({ required_error: 'La categoría es obligatoria.' })
    .int()
    .positive('Categoría inválida.'),
  catalog_product_id: z.coerce.number().int().positive().nullable().optional().default(null),
  name: z
    .string({ required_error: 'El nombre del producto es obligatorio.' })
    .trim()
    .min(1, 'Ingresa el nombre del producto.')
    .max(150, 'Máximo 150 caracteres.'),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor a 0.').max(9999).default(1),
  unit: z.string().trim().min(1).max(30).default('pza'),
  notes: z.string().trim().max(255).optional().default(''),
  estimated_price: z
    .union([z.coerce.number().min(0).max(999999), z.null(), z.literal('')])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v)),
  is_purchased: z.boolean().optional().default(false),
});

export const updateItemSchema = z
  .object({
    category_id: z.coerce.number().int().positive().optional(),
    name: z.string().trim().min(1).max(150).optional(),
    quantity: z.coerce.number().positive().max(9999).optional(),
    unit: z.string().trim().min(1).max(30).optional(),
    notes: z.string().trim().max(255).optional(),
    estimated_price: z
      .union([z.coerce.number().min(0).max(999999), z.null(), z.literal('')])
      .optional()
      .transform((v) => (v === '' ? null : v)),
    is_purchased: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Debes enviar al menos un campo para actualizar.',
  });

const syncOperationSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('UPSERT_LIST'),
    client_id: z.string().trim().min(1).max(64),
    payload: z.object({
      name: z.string().trim().min(1).max(120),
      description: z.string().trim().max(255).optional().default(''),
      is_archived: z.boolean().optional().default(false),
    }),
  }),
  z.object({
    type: z.literal('DELETE_LIST'),
    client_id: z.string().trim().min(1).max(64),
  }),
  z.object({
    type: z.literal('UPSERT_ITEM'),
    client_id: z.string().trim().min(1).max(64),
    list_client_id: z.string().trim().min(1).max(64),
    payload: z.object({
      category_id: z.coerce.number().int().positive(),
      catalog_product_id: z.coerce.number().int().positive().nullable().optional().default(null),
      name: z.string().trim().min(1).max(150),
      quantity: z.coerce.number().positive().max(9999).default(1),
      unit: z.string().trim().min(1).max(30).default('pza'),
      notes: z.string().trim().max(255).optional().default(''),
      estimated_price: z.union([z.coerce.number().min(0).max(999999), z.null()]).optional().default(null),
      is_purchased: z.boolean().default(false),
    }),
  }),
  z.object({
    type: z.literal('DELETE_ITEM'),
    client_id: z.string().trim().min(1).max(64),
  }),
  z.object({
    type: z.literal('CLEAR_PURCHASED'),
    list_client_id: z.string().trim().min(1).max(64),
  }),
]);

export const syncBatchSchema = z.object({
  operations: z.array(syncOperationSchema).max(500),
});
