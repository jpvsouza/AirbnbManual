import { z } from 'zod';

const optionalUrl = z.string().trim().url('URL inválida').or(z.literal('')).optional();

const addressSchema = z.object({
  street: z.string().trim().default(''),
  number: z.string().trim().optional().default(''),
  complement: z.string().trim().optional().default(''),
  neighborhood: z.string().trim().optional().default(''),
  city: z.string().trim().default(''),
  state: z.string().trim().optional().default(''),
  zipCode: z.string().trim().optional().default(''),
  country: z.string().trim().optional().default('Brasil'),
  formatted: z.string().trim().min(5, 'Informe o endereço completo'),
});

const coordinatesSchema = z
  .object({
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
  })
  .optional();

const checkInSchema = z.object({
  time: z.string().trim().default('15:00'),
  instructions: z.string().trim().default(''),
  accessType: z
    .enum(['lockbox', 'smartlock', 'in_person', 'reception', 'other'])
    .optional()
    .default('smartlock'),
  accessCode: z.string().trim().optional().default(''),
  steps: z.array(z.string().trim().min(1)).default([]),
});

const checkOutSchema = z.object({
  time: z.string().trim().default('11:00'),
  instructions: z.string().trim().optional().default(''),
  checklist: z.array(z.string().trim().min(1)).default([]),
});

const wifiSchema = z.object({
  ssid: z.string().trim().default(''),
  password: z.string().trim().default(''),
  encryption: z.enum(['WPA', 'WEP', 'nopass']).default('WPA'),
  notes: z.string().trim().optional().default(''),
});

const houseRuleSchema = z.object({
  id: z.string().min(1),
  category: z
    .enum(['quiet_hours', 'pets', 'smoking', 'trash', 'parking', 'guests', 'general'])
    .default('general'),
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(400).optional().default(''),
  allowed: z.boolean().default(false),
});

const recommendationSchema = z.object({
  id: z.string().min(1),
  category: z
    .enum(['restaurant', 'cafe', 'market', 'pharmacy', 'tour', 'other'])
    .default('restaurant'),
  name: z.string().trim().min(2).max(140),
  description: z.string().trim().max(400).optional().default(''),
  imageUrl: optionalUrl,
  googleMapsUrl: z.string().trim().url('Link do Google Maps inválido'),
  distance: z.string().trim().max(60).optional().default(''),
});

export const createPropertySchema = z.object({
  title: z.string().trim().min(2, 'Título do imóvel é obrigatório').max(140),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, 'Slug deve conter apenas letras minúsculas, números e hífens')
    .min(3)
    .max(72)
    .optional(),
  subtitle: z.string().trim().max(200).optional().default(''),
  welcomeMessage: z.string().trim().max(1000).optional().default(''),
  coverImageUrl: optionalUrl,
  galleryUrls: z.array(z.string().trim().url()).optional().default([]),
  address: addressSchema,
  coordinates: coordinatesSchema,
  checkIn: checkInSchema.optional().default({
    time: '15:00',
    instructions: '',
    accessType: 'smartlock',
    accessCode: '',
    steps: [],
  }),
  checkOut: checkOutSchema.optional().default({
    time: '11:00',
    instructions: '',
    checklist: [],
  }),
  wifi: wifiSchema.optional().default({
    ssid: '',
    password: '',
    encryption: 'WPA',
    notes: '',
  }),
  houseRules: z.array(houseRuleSchema).optional().default([]),
  whatsappNumber: z.string().trim().max(30).optional().default(''),
  recommendations: z.array(recommendationSchema).optional().default([]),
  isPublished: z.boolean().optional().default(false),
});

export const updatePropertySchema = createPropertySchema.partial();

export const togglePublishSchema = z.object({
  isPublished: z.boolean(),
});
