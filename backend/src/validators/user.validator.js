import { z } from 'zod';

export const createUserSchema = z.object({
  name: z
    .string({ required_error: 'El nombre es obligatorio.' })
    .trim()
    .min(2, 'Mínimo 2 caracteres.')
    .max(100),
  email: z
    .string({ required_error: 'El correo es obligatorio.' })
    .trim()
    .toLowerCase()
    .email('Correo electrónico inválido.')
    .max(150),
  password: z
    .string({ required_error: 'La contraseña es obligatoria.' })
    .min(6, 'Mínimo 6 caracteres.')
    .max(100),
  role: z.enum(['SUPERADMIN', 'USER']).default('USER'),
  active: z.boolean().optional().default(true),
});

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    email: z.string().trim().toLowerCase().email().max(150).optional(),
    password: z.string().min(6).max(100).optional(),
    role: z.enum(['SUPERADMIN', 'USER']).optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Debes enviar al menos un campo para actualizar.',
  });
