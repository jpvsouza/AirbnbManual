import { Router } from 'express';
import { z } from 'zod';
import { Property } from '../../models/Property';
import { Tenant } from '../../models/Tenant';
import { AppError } from '../../utils/AppError';
import { asyncHandler, slugify } from '../../utils/helpers';
import { validateBody } from '../../middlewares/validate';
import {
  authenticate,
  enforceTenantScope,
  requirePermission,
} from '../rbac/rbac.middleware';
import { PERMISSIONS } from '../rbac/permissions';
import { getPlanDefinition } from '../billing/billing.types';
import {
  createPropertySchema,
  togglePublishSchema,
  updatePropertySchema,
} from './properties.validation';
import { recordAuditLog } from '../audit/audit.service';

const adminRouter = Router();
const publicRouter = Router();

// --- Tenant-scoped Admin/Host routes (/api/properties) ---
adminRouter.use(authenticate, enforceTenantScope);

adminRouter.get(
  '/',
  requirePermission(PERMISSIONS.PROPERTY_READ),
  asyncHandler(async (req, res) => {
    const properties = await Property.find({ tenantId: req.tenantId })
      .sort({ updatedAt: -1 })
      .lean();

    res.json({ success: true, data: properties });
  })
);

adminRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.PROPERTY_READ),
  asyncHandler(async (req, res) => {
    const property = await Property.findOne({
      _id: req.params.id,
      tenantId: req.tenantId,
    }).lean();

    if (!property) {
      throw AppError.notFound('Imóvel não encontrado');
    }

    res.json({ success: true, data: property });
  })
);

adminRouter.post(
  '/',
  requirePermission(PERMISSIONS.PROPERTY_WRITE),
  validateBody(createPropertySchema),
  asyncHandler(async (req, res) => {
    const payload = req.body as z.infer<typeof createPropertySchema>;

    // Enforce plan property quota
    const tenant = await Tenant.findById(req.tenantId).lean();
    if (!tenant) throw AppError.notFound('Tenant não encontrado');

    const plan = getPlanDefinition(tenant.plan);
    if (plan.maxProperties !== null) {
      const currentCount = await Property.countDocuments({ tenantId: req.tenantId });
      if (currentCount >= plan.maxProperties) {
        throw AppError.forbidden(
          `Limite do plano ${plan.name} atingido (${plan.maxProperties} imóvel/imóveis). Faça upgrade para adicionar mais.`
        );
      }
    }

    const baseSlug = slugify(payload.slug ?? payload.title) || 'imovel';
    let uniqueSlug = baseSlug;
    let counter = 1;
    while (await Property.exists({ slug: uniqueSlug })) {
      uniqueSlug = `${baseSlug}-${counter++}`;
    }

    const property = await Property.create({
      ...payload,
      slug: uniqueSlug,
      tenantId: req.tenantId,
      whatsappNumber: payload.whatsappNumber || tenant.branding?.defaultWhatsapp || '',
    });

    await recordAuditLog({
      req,
      action: 'property.created',
      resource: 'property',
      resourceId: property.id,
      metadata: { title: property.title, slug: property.slug },
    });

    res.status(201).json({ success: true, data: property });
  })
);

adminRouter.patch(
  '/:id',
  requirePermission(PERMISSIONS.PROPERTY_WRITE),
  validateBody(updatePropertySchema),
  asyncHandler(async (req, res) => {
    const payload = req.body as z.infer<typeof updatePropertySchema>;

    const property = await Property.findOne({
      _id: req.params.id,
      tenantId: req.tenantId,
    });
    if (!property) {
      throw AppError.notFound('Imóvel não encontrado');
    }

    if (payload.slug && payload.slug !== property.slug) {
      const cleanSlug = slugify(payload.slug);
      const exists = await Property.exists({
        slug: cleanSlug,
        _id: { $ne: property._id },
      });
      if (exists) {
        throw AppError.conflict('Este slug já está sendo utilizado por outro guia');
      }
      property.slug = cleanSlug;
    }

    const { slug: _ignoredSlug, ...rest } = payload;
    Object.assign(property, rest);
    await property.save();

    await recordAuditLog({
      req,
      action: 'property.updated',
      resource: 'property',
      resourceId: property.id,
      metadata: { slug: property.slug },
    });

    res.json({ success: true, data: property });
  })
);

adminRouter.patch(
  '/:id/publish',
  requirePermission(PERMISSIONS.PROPERTY_PUBLISH),
  validateBody(togglePublishSchema),
  asyncHandler(async (req, res) => {
    const { isPublished } = req.body as z.infer<typeof togglePublishSchema>;
    const property = await Property.findOneAndUpdate(
      { _id: req.params.id, tenantId: req.tenantId },
      { isPublished },
      { new: true }
    );

    if (!property) {
      throw AppError.notFound('Imóvel não encontrado');
    }

    await recordAuditLog({
      req,
      action: isPublished ? 'property.published' : 'property.unpublished',
      resource: 'property',
      resourceId: property.id,
      metadata: { slug: property.slug },
    });

    res.json({ success: true, data: property });
  })
);

adminRouter.delete(
  '/:id',
  requirePermission(PERMISSIONS.PROPERTY_DELETE),
  asyncHandler(async (req, res) => {
    const property = await Property.findOneAndDelete({
      _id: req.params.id,
      tenantId: req.tenantId,
    });

    if (!property) {
      throw AppError.notFound('Imóvel não encontrado');
    }

    await recordAuditLog({
      req,
      action: 'property.deleted',
      resource: 'property',
      resourceId: property.id,
      metadata: { title: property.title, slug: property.slug },
    });

    res.json({ success: true, message: 'Imóvel removido com sucesso' });
  })
);

// --- Public Guest Guide route (/api/public/guides/:slug) ---
publicRouter.get(
  '/guides/:slug',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug).toLowerCase().trim();
    const property = await Property.findOne({ slug, isPublished: true }).lean();

    if (!property) {
      throw AppError.notFound('Guia digital não encontrado ou ainda não publicado');
    }

    const tenant = await Tenant.findById(property.tenantId)
      .select('name slug status branding')
      .lean();

    if (!tenant || tenant.status === 'suspended') {
      throw AppError.notFound('Este guia não está disponível no momento');
    }

    // Increment guide view count asynchronously
    Property.updateOne({ _id: property._id }, { $inc: { viewCount: 1 } }).catch(() => undefined);

    res.json({
      success: true,
      data: {
        property: {
          id: property._id.toString(),
          slug: property.slug,
          title: property.title,
          subtitle: property.subtitle,
          welcomeMessage: property.welcomeMessage,
          coverImageUrl: property.coverImageUrl,
          galleryUrls: property.galleryUrls,
          address: property.address,
          coordinates: property.coordinates,
          checkIn: property.checkIn,
          checkOut: property.checkOut,
          wifi: property.wifi,
          houseRules: property.houseRules,
          whatsappNumber: property.whatsappNumber || tenant.branding?.defaultWhatsapp || '',
          recommendations: property.recommendations,
          updatedAt: property.updatedAt,
        },
        branding: {
          hostName: tenant.branding?.displayName || tenant.name,
          logoUrl: tenant.branding?.logoUrl || '',
          primaryColor: tenant.branding?.primaryColor || '#0F766E',
          accentColor: tenant.branding?.accentColor || '#F59E0B',
          footerText: tenant.branding?.footerText || '',
        },
      },
    });
  })
);

export const propertiesRoutes = adminRouter;
export const publicGuidesRoutes = publicRouter;
