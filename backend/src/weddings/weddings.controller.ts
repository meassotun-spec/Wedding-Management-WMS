import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsDateString, IsEmail, IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { WeddingsService } from './weddings.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ModuleAccess } from '../common/decorators/module-access.decorator';
import { AuthUser } from '../common/types/auth.types';

class WeddingDto {
  @IsString()
  title: string;

  @IsOptional() @IsString() brideName?: string;
  @IsOptional() @IsString() groomName?: string;

  @IsDateString()
  eventDate: string;

  @IsOptional() @IsString() eventTime?: string;
  @IsOptional() @IsString() venueName?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() mapUrl?: string;
  @IsOptional() @IsNumber() @Min(0) budget?: number;
  @IsOptional() @IsIn(['USD', 'KHR']) currency?: 'USD' | 'KHR';
  @IsOptional() @IsString() telegramChatId?: string;
  @IsOptional() @IsString() coverImageUrl?: string;
  @IsOptional() @IsString() notes?: string;
}

class UpdateWeddingDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() brideName?: string;
  @IsOptional() @IsString() groomName?: string;
  @IsOptional() @IsDateString() eventDate?: string;
  @IsOptional() @IsString() eventTime?: string;
  @IsOptional() @IsString() venueName?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() mapUrl?: string;
  @IsOptional() @IsNumber() @Min(0) budget?: number;
  @IsOptional() @IsIn(['USD', 'KHR']) currency?: 'USD' | 'KHR';
  @IsOptional() @IsString() telegramChatId?: string;
  @IsOptional() @IsString() coverImageUrl?: string;
  @IsOptional() @IsString() notes?: string;
}

class AddMemberDto {
  @IsEmail()
  email: string;

  @IsIn(['couple', 'agency', 'vendor', 'viewer'])
  memberRole: 'couple' | 'agency' | 'vendor' | 'viewer';

  @IsOptional() @IsString() permissionsNote?: string;
}

@ApiTags('Weddings')
@ApiBearerAuth()
@ModuleAccess('weddings')
@Controller('weddings')
export class WeddingsController {
  constructor(private readonly weddingsService: WeddingsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.weddingsService.listForUser(user);
  }

  @Get(':id')
  getOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.weddingsService.getOne(id, user);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: WeddingDto) {
    return this.weddingsService.create(user, dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateWeddingDto,
  ) {
    return this.weddingsService.update(id, user, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.weddingsService.remove(id, user);
  }

  @Get(':id/members')
  members(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.weddingsService.getMembers(id, user);
  }

  @Post(':id/members')
  addMember(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: AddMemberDto,
  ) {
    return this.weddingsService.addMember(id, user, dto);
  }

  @Delete(':id/members/:memberId')
  removeMember(
    @Param('id', ParseIntPipe) id: number,
    @Param('memberId', ParseIntPipe) memberId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.weddingsService.removeMember(id, memberId, user);
  }
}
