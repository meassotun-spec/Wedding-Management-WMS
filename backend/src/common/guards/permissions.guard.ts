import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MODULE_KEY } from '../decorators/module-access.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { allows, ModuleKey } from '../permissions';
import { PermissionsService } from '../services/permissions.service';
import { AuthUser } from '../types/auth.types';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissions: PermissionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const module = this.reflector.getAllAndOverride<ModuleKey>(MODULE_KEY, targets);
    if (!module || this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const request = context.switchToHttp().getRequest();
    const user: AuthUser = request.user;
    const needed = ['GET', 'HEAD'].includes(request.method) ? 'view' : 'manage';
    const level = (await this.permissions.forRole(user.role))[module];
    if (!allows(level, needed)) {
      throw new ForbiddenException(
        level === 'view'
          ? 'Your role can view this, but not change it.'
          : 'Your role does not have access to this.',
      );
    }
    return true;
  }
}
