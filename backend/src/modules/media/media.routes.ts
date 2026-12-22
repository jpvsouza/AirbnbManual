import { Router } from 'express';
import { z } from 'zod';
import { MediaAsset } from '../../models/MediaAsset';
import { Tenant } from '../../models/Tenant';
import { isR2Configured } from '../../config/env';
import { AppError } from '../../utils/AppError';
import { asyncHandler } from '../../utils/helpers';
import { validateBody } from '../../middlewares/validate';
import {
  authenticate,
  enforceTenantScope,
  requirePermission,
} from '../rbac/rbac.middleware';
import { PERMISSIONS } from '../rbac/permissions';
import { getPlanDefinition } from '../billing/billing.types';
import { createPresignedUploadUrl, deleteR2Object } from './r2.service';
import { recordAuditLog } from '../audit/audit.service';

const router = Router();

const presignSchema = z.object({
  contentType: z.string().min(3),
  sizeBytes: z.coerce.number().int().positive(),
  purpose: z.enum(['cover', 'gallery', 'logo', 'recommendation']),
  propertyId: z.string().optional(),
});

router.use(authenticate, enforceTenantScope);

router.get(
  '/status',
  requirePermission(PERMISSIONS.MEDIA_UPLOAD),
  (_req, res) => {
    res.json({
      success: true,
      data: {
        r2Configured: isR2Configured,
      },
    });
  }
);

router.get(
  '/',
  requirePermission(PERMISSIONS.MEDIA_UPLOAD),
  asyncHandler(async (req, res) => {
    const assets = await MediaAsset.find({
      tenantId: req.tenantId,
      status: 'uploaded',
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({ success: true, data: assets });
  })
);

router.post(
  '/presign',
  requirePermission(PERMISSIONS.MEDIA_UPLOAD),
  validateBody(presignSchema),
  asyncHandler(async (req, res) => {
    const { contentType, sizeBytes, purpose, propertyId } = req.body as z.infer<
      typeof presignSchema
    >;

    const tenant = await Tenant.findById(req.tenantId).lean();
    if (!tenant) throw AppError.notFound('Tenant não encontrado');

    const plan = getPlanDefinition(tenant.plan);
    const maxStorageBytes = plan.maxStorageMb * 1024 * 1024;
    if (tenant.storageBytesUsed + sizeBytes > maxStorageBytes) {
      throw AppError.forbidden(
        `Limite de armazenamento do plano ${plan.name} (${plan.maxStorageMb} MB) excedido.`
      );
    }

    const presigned = await createPresignedUploadUrl({
      tenantId: req.tenantId!,
      purpose,
      contentType,
      sizeBytes,
    });

    const asset = await MediaAsset.create({
      tenantId: req.tenantId,
      uploadedBy: req.auth!.userId,
      propertyId: propertyId || null,
      key: presigned.key,
      publicUrl: presigned.publicUrl,
      contentType,
      sizeBytes,
      purpose,
      status: 'pending',
    });

    res.status(201).json({
      success: true,
      data: {
        assetId: asset.id,
        key: presigned.key,
        uploadUrl: presigned.uploadUrl,
        publicUrl: presigned.publicUrl,
        expiresInSeconds: presigned.expiresInSeconds,
      },
    });
  })
);

router.post(
  '/:assetId/confirm',
  requirePermission(PERMISSIONS.MEDIA_UPLOAD),
  asyncHandler(async (req, res) => {
    const asset = await MediaAsset.findOne({
      _id: req.params.assetId,
      tenantId: req.tenantId,
    });
    if (!asset) throw AppError.notFound('Arquivo de mídia não encontrado');

    if (asset.status !== 'uploaded') {
      asset.status = 'uploaded';
      await asset.save();
      await Tenant.findByIdAndUpdate(req.tenantId, {
        $inc: { storageBytesUsed: asset.sizeBytes },
      });

      await recordAuditLog({
        req,
        action: 'media.uploaded',
        resource: 'media',
        resourceId: asset.id,
        metadata: { purpose: asset.purpose, sizeBytes: asset.sizeBytes },
      });
    }

    res.json({ success: true, data: asset });
  })
);

router.delete(
  '/:assetId',
  requirePermission(PERMISSIONS.MEDIA_DELETE),
  asyncHandler(async (req, res) => {
    const asset = await MediaAsset.findOneAndDelete({
      _id: req.params.assetId,
      tenantId: req.tenantId,
    });
    if (!asset) throw AppError.notFound('Arquivo de mídia não encontrado');

    await deleteR2Object(asset.key);

    if (asset.status === 'uploaded') {
      const tenant = await Tenant.findById(req.tenantId);
      if (tenant) {
        tenant.storageBytesUsed = Math.max(0, tenant.storageBytesUsed - asset.sizeBytes);
        await tenant.save();
      }
    }

    await recordAuditLog({
      req,
      action: 'media.deleted',
      resource: 'media',
      resourceId: asset.id,
      metadata: { key: asset.key },
    });

    res.json({ success: true, message: 'Mídia removida com sucesso' });
  })
);

export const mediaRoutes = router;
