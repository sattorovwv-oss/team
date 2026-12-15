import { applyDecorators, createParamDecorator, ExecutionContext, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Role } from '../enums';
import { JwtAuthGuard, RolesGuard } from '../guards';
import { ErrorResponseDto } from '../dto/responses.dto';

export const ROLES_KEY = 'roles';
export const IS_OPTIONAL_AUTH = 'optionalAuth';

export interface JwtUser {
  id: number;
  phone: string;
  role: Role;
}

/** Injects the logged-in user taken from the JWT. */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): JwtUser => {
  return ctx.switchToHttp().getRequest().user;
});

/** Requires a valid Bearer token; with roles, also requires one of them. */
export function Auth(...roles: Role[]) {
  const decorators = [
    SetMetadata(ROLES_KEY, roles),
    UseGuards(JwtAuthGuard, RolesGuard),
    ApiBearerAuth('JWT'),
    ApiUnauthorizedResponse({ description: 'Token missing or invalid', type: ErrorResponseDto }),
  ];
  if (roles.length) {
    decorators.push(ApiForbiddenResponse({ description: `Only for: ${roles.join(', ')}`, type: ErrorResponseDto }));
  }
  return applyDecorators(...decorators);
}

/** Shortcut for admin-only endpoints. */
export const AdminOnly = () => Auth(Role.ADMIN);
