import { Role } from '../modules/rbac/permissions';

export interface AuthContext {
  userId: string;
  email: string;
  name: string;
  role: Role;
  tenantId: string | null;
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      tenantId?: string;
    }
  }
}
