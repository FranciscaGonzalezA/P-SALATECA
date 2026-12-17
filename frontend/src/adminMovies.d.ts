import type { ComponentType } from 'react';
import type { AuthenticatedUserDto } from '@salateca/contracts';
export const AdminPanel: ComponentType<{ user: AuthenticatedUserDto; onLogout: () => void }>;
