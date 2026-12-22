import { z } from 'zod';

const hexColorRegex = /^#([0-9A-Fa-f]{6})$/;

export const updateBrandingSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  branding: z.object({
    displayName: z.string().trim().max(120).optional(),
    logoUrl: z.string().trim().url('URL do logo inválida').or(z.literal('')).optional(),
    primaryColor: z.string().regex(hexColorRegex, 'Cor primária deve ser HEX (#RRGGBB)').optional(),
    accentColor: z.string().regex(hexColorRegex, 'Cor secundária deve ser HEX (#RRGGBB)').optional(),
    defaultWhatsapp: z.string().trim().max(30).optional(),
    footerText: z.string().trim().max(200).optional(),
  }),
});

export const createTeamMemberSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(100),
  role: z.enum(['admin', 'host']).default('host'),
  permissions: z.array(z.string()).optional(),
});
