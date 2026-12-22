import { Router } from 'express';
import { z } from 'zod';
import { Tenant } from '../../models/Tenant';
import { User } from '../../models/User';
import { Property } from '../../models/Property';
import { MediaAsset } from '../../models/MediaAsset';
import { AuditLog } from '../../models/AuditLog';
import { AppError } from '../../utils/AppError';
import { asyncHandler, slugify } from '../../utils/helpers';
import { validateBody } from '../../middlewares/validate';
import { authenticate, requireRole } from '../rbac/rbac.middleware';
import { DEFAULT_ROLE_PERMISSIONS } from '../rbac/permissions';
import { hashPassword, serializeUser } from '../auth/auth.service';
import { getPlanDefinition } from '../billing/billing.types';
import { createTenantSchema, updateTenantSchema } from './superadmin.validation';
import { recordAuditLog } from '../audit/audit.service';

const router = Router();

router.use(authenticate, requireRole('superadmin'));

// Global platform metrics
router.get(
  '/metrics',
  asyncHandler(async (_req, res) => {
    const [
      totalTenants,
      activeTenants,
      suspendedTenants,
      totalUsers,
      totalProperties,
      publishedProperties,
      storageAgg,
      viewsAgg,
      tenantsByPlan,
    ] = await Promise.all([
      Tenant.countDocuments(),
      Tenant.countDocuments({ status: 'active' }),
      Tenant.countDocuments({ status: 'suspended' }),
      User.countDocuments(),
      Property.countDocuments(),
      Property.countDocuments({ isPublished: true }),
      Tenant.aggregate([
        { $group: { _id: null, totalBytes: { $sum: '$storageBytesUsed' } } },
      ]),
      Property.aggregate([
        { $group: { _id: null, totalViews: { $sum: '$viewCount' } } },
      ]),
      Tenant.aggregate([
        { $match: { status: { $ne: 'suspended' } } },
        { $group: { _id: '$plan', count: { $sum: 1 } } },
      ]),
    ]);

    const estimatedMrrBrl = tenantsByPlan.reduce((sum, item) => {
      const planDef = getPlanDefinition(item._id);
      return sum + planDef.priceMonthlyBrl * item.count;
    }, 0);

    res.json({
      success: true,
      data: {
        tenants: {
          total: totalTenants,
          active: activeTenants,
          suspended: suspendedTenants,
          byPlan: tenantsByPlan.reduce<Record<string, number>>((acc, item) => {
            acc[item._id] = item.count;
            return acc;
          }, {}),
        },
        users: {
          total: totalUsers,
        },
        properties: {
          total: totalProperties,
          published: publishedProperties,
          totalGuideViews: viewsAgg[0]?.totalViews ?? 0,
        },
        storage: {
          totalBytesUsed: storageAgg[0]?.totalBytes ?? 0,
        },
        billing: {
          estimatedMrrBrl,
        },
      },
    });
  })
);

// List all tenants with per-tenant property count, published guides, user count, and R2 storage usage
router.get(
  '/tenants',
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';

    const filter: Record<string, unknown> = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { slug: { $regex: search, $options: 'i' } },
      ];
    }
    if (status && ['active', 'suspended', 'trial'].includes(status)) {
      filter.status = status;
    }

    const tenants = await Tenant.find(filter).sort({ createdAt: -1 }).lean();
    const tenantIds = tenants.map((t) => t._id);

    const [propertyStats, userStats, mediaStats] = await Promise.all([
      Property.aggregate([
        { $match: { tenantId: { $in: tenantIds } } },
        {
          $group: {
            _id: '$tenantId',
            totalProperties: { $sum: 1 },
            publishedProperties: {
              $sum: { $cond: ['$isPublished', 1, 0] },
            },
            totalViews: { $sum: '$viewCount' },
          },
        },
      ]),
      User.aggregate([
        { $match: { tenantId: { $in: tenantIds } } },
        { $group: { _id: '$tenantId', userCount: { $sum: 1 } } },
      ]),
      MediaAsset.aggregate([
        { $match: { tenantId: { $in: tenantIds }, status: 'uploaded' } },
        {
          $group: {
            _id: '$tenantId',
            assetCount: { $sum: 1 },
            totalBytes: { $sum: '$sizeBytes' },
          },
        },
      ]),
    ]);

    const propMap = new Map(propertyStats.map((p) => [p._id.toString(), p]));
    const userMap = new Map(userStats.map((u) => [u._id.toString(), u]));
    const mediaMap = new Map(mediaStats.map((m) => [m._id.toString(), m]));

    const enriched = tenants.map((tenant) => {
      const id = tenant._id.toString();
      const props = propMap.get(id);
      const users = userMap.get(id);
      const media = mediaMap.get(id);
      return {
        id,
        name: tenant.name,
        slug: tenant.slug,
        status: tenant.status,
        plan: tenant.plan,
        subscriptionStatus: tenant.subscriptionStatus,
        stripeCustomerId: tenant.stripeCustomerId ?? null,
        branding: tenant.branding,
        storageBytesUsed: Math.max(tenant.storageBytesUsed, media?.totalBytes ?? 0),
        mediaAssetCount: media?.assetCount ?? 0,
        totalProperties: props?.totalProperties ?? 0,
        publishedProperties: props?.publishedProperties ?? 0,
        totalGuideViews: props?.totalViews ?? 0,
        userCount: users?.userCount ?? 0,
        createdAt: tenant.createdAt,
      };
    });

    res.json({ success: true, data: enriched });
  })
);

// Create a new tenant + initial admin user
router.post(
  '/tenants',
  validateBody(createTenantSchema),
  asyncHandler(async (req, res) => {
    const data = req.body as z.infer<typeof createTenantSchema>;

    const emailExists = await User.exists({ email: data.adminEmail });
    if (emailExists) {
      throw AppError.conflict('Já existe um usuário com este e-mail');
    }

    const baseSlug = slugify(data.slug ?? data.name) || 'tenant';
    let slug = baseSlug;
    let suffix = 1;
    while (await Tenant.exists({ slug })) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const tenant = await Tenant.create({
      name: data.name,
      slug,
      plan: data.plan,
      status: data.status,
      subscriptionStatus: data.plan === 'free' ? 'active' : 'trialing',
      branding: {
        displayName: data.name,
        primaryColor: '#0F766E',
        accentColor: '#F59E0B',
      },
    });

    const passwordHash = await hashPassword(data.adminPassword);
    const adminUser = await User.create({
      name: data.adminName,
      email: data.adminEmail,
      passwordHash,
      role: 'admin',
      tenantId: tenant._id,
      permissions: DEFAULT_ROLE_PERMISSIONS.admin,
    });

    await recordAuditLog({
      req,
      action: 'superadmin.tenant.created',
      resource: 'tenant',
      resourceId: tenant.id,
      tenantId: tenant.id,
      metadata: { name: tenant.name, plan: tenant.plan, adminEmail: adminUser.email },
    });

    res.status(201).json({
      success: true,
      data: {
        tenant,
        adminUser: serializeUser(adminUser),
      },
    });
  })
);

// Update tenant status / plan / subscription
router.patch(
  '/tenants/:id',
  validateBody(updateTenantSchema),
  asyncHandler(async (req, res) => {
    const updates = req.body as z.infer<typeof updateTenantSchema>;
    const tenant = await Tenant.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!tenant) {
      throw AppError.notFound('Tenant não encontrado');
    }

    await recordAuditLog({
      req,
      action: 'superadmin.tenant.updated',
      resource: 'tenant',
      resourceId: tenant.id,
      tenantId: tenant.id,
      metadata: updates,
    });

    res.json({ success: true, data: tenant });
  })
);

// List platform users
router.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const users = await User.find()
      .populate('tenantId', 'name slug plan status')
      .sort({ createdAt: -1 })
      .limit(200);

    res.json({
      success: true,
      data: users.map((u) => {
        const tenantPop = u.tenantId as unknown as {
          _id?: { toString(): string };
          name?: string;
          slug?: string;
          plan?: string;
          status?: string;
        } | null;
        return {
          ...serializeUser(u),
          tenant: tenantPop?.name
            ? {
                id: tenantPop._id?.toString(),
                name: tenantPop.name,
                slug: tenantPop.slug,
                plan: tenantPop.plan,
                status: tenantPop.status,
              }
            : null,
          createdAt: u.createdAt,
        };
      }),
    });
  })
);

// Audit logs
router.get(
  '/audit-logs',
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const action = typeof req.query.action === 'string' ? req.query.action.trim() : '';

    const filter: Record<string, unknown> = {};
    if (action) {
      filter.action = { $regex: action, $options: 'i' };
    }

    const logs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    res.json({ success: true, data: logs });
  })
);

export const superadminRoutes = router;
