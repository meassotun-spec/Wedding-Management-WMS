import { Global, Module } from '@nestjs/common';
import { WeddingAccessService } from './services/access.service';

@Global()
@Module({
  providers: [WeddingAccessService],
  exports: [WeddingAccessService],
})
export class CommonModule {}
