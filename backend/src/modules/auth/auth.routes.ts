import { Router } from 'express';
import { z } from 'zod';
import { Tenant } from '../../models/Tenant';
import { User } from '../../models/User';
import { AppError } from '../../utils/AppError';
import { asyncHandler, slugify } from '../../utils/helpers';
import { validateBody } from '../../middlewares/validate';
import { authenticate } from '../rbac/rbac.middleware';
import { DEFAULT_ROLE_PERMISSIONS } from '../rbac/permissions';
import { loginSchema, refreshSchema, registerSchema } from './auth.validation';
import {
  hashPassword,
  hashToken,
  serializeUser,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken,
} from './auth.service';
import { recordAuditLog } from '../audit/audit.service';

const router = Router();

router.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password, companyName, plan, whatsapp } = req.body as z.infer<
      typeof registerSchema
    >;

    const existingUser = await User.findOne({ email }).lean();
    if (existingUser) {
      throw AppError.conflict('Já existe uma conta cadastrada com este e-mail');
    }

    const baseSlug = slugify(companyName) || 'anfitriao';
    let slug = baseSlug;
    let suffix = 1;
    while (await Tenant.exists({ slug })) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const tenant = await Tenant.create({
      name: companyName,
      slug,
      status: 'active',
      plan,
      subscriptionStatus: plan === 'free' ? 'active' : 'trialing',
      branding: {
        displayName: companyName,
        primaryColor: '#0F766E',
        accentColor: '#F59E0B',
        defaultWhatsapp: whatsapp ?? '',
      },
    });

    const passwordHash = await hashPassword(password);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'admin',
      tenantId: tenant._id,
      permissions: DEFAULT_ROLE_PERMISSIONS.admin,
      lastLoginAt: new Date(),
    });

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    user.refreshTokenHash = hashToken(refreshToken);
    await user.save();

    await recordAuditLog({
      req,
      action: 'auth.register',
      resource: 'tenant',
      resourceId: tenant.id,
      tenantId: tenant.id,
      metadata: { email, plan },
    });

    res.status(201).json({
      success: true,
      data: {
        user: serializeUser(user),
        tenant: {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          status: tenant.status,
          plan: tenant.plan,
          branding: tenant.branding,
        },
        tokens: { accessToken, refreshToken },
      },
    });
  })
);

router.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;

    const user = await User.findOne({ email }).select('+passwordHash +refreshTokenHash');
    if (!user || !user.isActive) {
      throw AppError.unauthorized('E-mail ou senha inválidos');
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      throw AppError.unauthorized('E-mail ou senha inválidos');
    }

    let tenant = null;
    if (user.tenantId) {
      tenant = await Tenant.findById(user.tenantId);
      if (tenant && tenant.status === 'suspended' && user.role !== 'superadmin') {
        throw AppError.forbidden('Conta suspensa. Entre em contato com o suporte.');
      }
    }

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    user.refreshTokenHash = hashToken(refreshToken);
    user.lastLoginAt = new Date();
    await user.save();

    await recordAuditLog({
      req,
      action: 'auth.login',
      resource: 'user',
      resourceId: user.id,
      tenantId: user.tenantId ? user.tenantId.toString() : null,
      metadata: { email: user.email, role: user.role },
    });

    res.json({
      success: true,
      data: {
        user: serializeUser(user),
        tenant: tenant
          ? {
              id: tenant.id,
              name: tenant.name,
              slug: tenant.slug,
              status: tenant.status,
              plan: tenant.plan,
              branding: tenant.branding,
            }
          : null,
        tokens: { accessToken, refreshToken },
      },
    });
  })
);

router.post(
  '/refresh',
  validateBody(refreshSchema),
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body as z.infer<typeof refreshSchema>;

    let payload: { sub: string; type: string };
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw AppError.unauthorized('Refresh token inválido ou expirado');
    }

    if (payload.type !== 'refresh') {
      throw AppError.unauthorized('Tipo de token inválido');
    }

    const user = await User.findById(payload.sub).select('+refreshTokenHash');
    if (!user || !user.isActive || !user.refreshTokenHash) {
      throw AppError.unauthorized('Sessão revogada. Faça login novamente.');
    }

    if (user.refreshTokenHash !== hashToken(refreshToken)) {
      // Possible token reuse: revoke stored hash
      user.refreshTokenHash = null;
      await user.save();
      throw AppError.unauthorized('Refresh token revogado');
    }

    const nextAccessToken = signAccessToken(user);
    const nextRefreshToken = signRefreshToken(user);
    user.refreshTokenHash = hashToken(nextRefreshToken);
    await user.save();

    res.json({
      success: true,
      data: {
        tokens: {
          accessToken: nextAccessToken,
          refreshToken: nextRefreshToken,
        },
      },
    });
  })
);

router.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    await User.findByIdAndUpdate(req.auth!.userId, { refreshTokenHash: null });
    res.json({ success: true, message: 'Logout realizado com sucesso' });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.auth!.userId);
    if (!user) throw AppError.notFound('Usuário não encontrado');

    const tenant = user.tenantId ? await Tenant.findById(user.tenantId).lean() : null;

    res.json({
      success: true,
      data: {
        user: serializeUser(user),
        tenant: tenant
          ? {
              id: tenant._id.toString(),
              name: tenant.name,
              slug: tenant.slug,
              status: tenant.status,
              plan: tenant.plan,
              subscriptionStatus: tenant.subscriptionStatus,
              branding: tenant.branding,
              storageBytesUsed: tenant.storageBytesUsed,
            }
          : null,
      },
    });
  })
);

export const authRoutes = router;
