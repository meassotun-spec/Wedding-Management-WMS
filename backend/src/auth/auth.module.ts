import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PasswordResetService } from './password-reset.service';
import { MailService } from './mail.service';
import { AuthController } from './auth.controller';

@Module({
  providers: [AuthService, PasswordResetService, MailService],
  controllers: [AuthController],
  exports: [AuthService, PasswordResetService],
})
export class AuthModule {}
