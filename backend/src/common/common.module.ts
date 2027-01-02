import { Global, Module } from '@nestjs/common';
import { WeddingAccessService } from './services/access.service';
import { PermissionsService } from './services/permissions.service';

@Global()
@Module({
  providers: [WeddingAccessService, PermissionsService],
  exports: [WeddingAccessService, PermissionsService],
})
export class CommonModule {}
