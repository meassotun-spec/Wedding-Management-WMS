import { Module } from '@nestjs/common';
import { WeddingsService } from './weddings.service';
import { WeddingsController } from './weddings.controller';

@Module({
  providers: [WeddingsService],
  controllers: [WeddingsController],
  exports: [WeddingsService],
})
export class WeddingsModule {}
