import { Router } from 'express';
import { z } from 'zod';
import { Tenant } from '../../models/Tenant';
import { User } from '../../models/User';
import { Property } from '../../models/Property';
import { AppError } from '../../utils/AppError';
import { asyncHandler } from '../../utils/helpers';
import { validateBody } from '../../middlewares/validate';
import {
  authenticate,
  enforceTenantScope,
  requirePermission,
} from '../rbac/rbac.middleware';
import { DEFAULT_ROLE_PERMISSIONS, PERMISSIONS } from '../rbac/permissions';
import { hashPassword, serializeUser } from '../auth/auth.service';
import { createTeamMemberSchema, updateBrandingSchema } from './tenants.validation';
import { recordAuditLog } from '../audit/audit.service';

const router = Router();

router.use(authenticate, enforceTenantScope);

router.get(
  '/current',
  requirePermission(PERMISSIONS.TENANT_READ),
  asyncHandler(async (req, res) => {
    const tenant = await Tenant.findById(req.tenantId).lean();
    if (!tenant) throw AppError.notFound('Tenant não encontrado');

    const [totalProperties, publishedProperties, totalViewsAgg] = await Promise.all([
      Property.countDocuments({ tenantId: req.tenantId }),
      Property.countDocuments({ tenantId: req.tenantId, isPublished: true }),
      Property.aggregate([
        { $match: { tenantId: tenant._id } },
        { $group: { _id: null, totalViews: { $sum: '$viewCount' } } },
      ]),
    ]);

    res.json({
      success: true,
      data: {
        id: tenant._id.toString(),
        name: tenant.name,
        slug: tenant.slug,
        status: tenant.status,
        plan: tenant.plan,
        subscriptionStatus: tenant.subscriptionStatus,
        branding: tenant.branding,
        storageBytesUsed: tenant.storageBytesUsed,
        stats: {
          totalProperties,
          publishedProperties,
          totalGuideViews: totalViewsAgg[0]?.totalViews ?? 0,
        },
      },
    });
  })
);

router.patch(
  '/current/branding',
  requirePermission(PERMISSIONS.TENANT_UPDATE),
  validateBody(updateBrandingSchema),
  asyncHandler(async (req, res) => {
    const { name, branding } = req.body as z.infer<typeof updateBrandingSchema>;
    const tenant = await Tenant.findById(req.tenantId);
    if (!tenant) throw AppError.notFound('Tenant não encontrado');

    if (name) tenant.name = name;
    tenant.branding = {
      ...tenant.branding,
      ...branding,
    };
    await tenant.save();

    await recordAuditLog({
      req,
      action: 'tenant.branding.updated',
      resource: 'tenant',
      resourceId: tenant.id,
    });

    res.json({
      success: true,
      data: {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        branding: tenant.branding,
      },
    });
  })
);

router.get(
  '/current/team',
  requirePermission(PERMISSIONS.TENANT_USERS_MANAGE),
  asyncHandler(async (req, res) => {
    const users = await User.find({ tenantId: req.tenantId }).sort({ createdAt: -1 });
    res.json({
      success: true,
      data: users.map(serializeUser),
    });
  })
);

router.post(
  '/current/team',
  requirePermission(PERMISSIONS.TENANT_USERS_MANAGE),
  validateBody(createTeamMemberSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password, role, permissions } = req.body as z.infer<
      typeof createTeamMemberSchema
    >;

    const exists = await User.exists({ email });
    if (exists) throw AppError.conflict('Este e-mail já está em uso');

    const passwordHash = await hashPassword(password);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
      tenantId: req.tenantId,
      permissions: permissions ?? DEFAULT_ROLE_PERMISSIONS[role],
    });

    await recordAuditLog({
      req,
      action: 'tenant.team.member_added',
      resource: 'user',
      resourceId: user.id,
      metadata: { email, role },
    });

    res.status(201).json({
      success: true,
      data: serializeUser(user),
    });
  })
);

export const tenantsRoutes = router;
