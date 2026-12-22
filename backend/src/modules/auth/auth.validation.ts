import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nome deve ter pelo menos 2 caracteres').max(120),
  email: z.string().trim().email('E-mail inválido').toLowerCase(),
  password: z
    .string()
    .min(8, 'Senha deve ter pelo menos 8 caracteres')
    .max(100),
  companyName: z
    .string()
    .trim()
    .min(2, 'Nome da empresa/anfitrião deve ter pelo menos 2 caracteres')
    .max(120),
  plan: z.enum(['free', 'starter', 'pro', 'enterprise']).optional().default('starter'),
  whatsapp: z.string().trim().max(30).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('E-mail inválido').toLowerCase(),
  password: z.string().min(1, 'Senha obrigatória'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(10, 'Refresh token obrigatório'),
});
