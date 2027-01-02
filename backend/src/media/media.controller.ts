import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { diskStorage } from 'multer';
import { extname, join } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { DatabaseService } from '../database/database.service';
import { WeddingAccessService } from '../common/services/access.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ModuleAccess } from '../common/decorators/module-access.decorator';
import { AuthUser } from '../common/types/auth.types';

class AddGalleryUrlDto {
  @IsString() title: string;
  @IsOptional() @IsString() album?: string;
  @IsString() imageUrl: string;
  @IsOptional() @IsBoolean() isCover?: boolean;
}

const uploadDir = join(process.cwd(), 'uploads');
if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });

@ApiTags('Pre-Wedding Photos & Media')
@ApiBearerAuth()
@ModuleAccess('gallery')
@Controller('weddings/:weddingId/gallery')
export class MediaController {
  constructor(
    private readonly db: DatabaseService,
    private readonly access: WeddingAccessService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  async list(@Param('weddingId', ParseIntPipe) weddingId: number, @CurrentUser() user: AuthUser) {
    await this.access.assertCanAccess(weddingId, user);
    return this.db.query(
      'SELECT * FROM gallery_items WHERE wedding_id = ? ORDER BY is_cover DESC, id DESC',
      [weddingId],
    );
  }

  @Post('url')
  async addUrl(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @Body() dto: AddGalleryUrlDto,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    if (dto.isCover) {
      await this.db.execute('UPDATE gallery_items SET is_cover = 0 WHERE wedding_id = ?', [weddingId]);
    }
    const res = await this.db.execute(
      `INSERT INTO gallery_items (wedding_id, title, album, image_url, source_type, is_cover, uploaded_by)
       VALUES (?, ?, ?, ?, 'url', ?, ?)`,
      [weddingId, dto.title.trim(), dto.album || 'pre-wedding', dto.imageUrl.trim(), dto.isCover ? 1 : 0, user.id],
    );
    return this.db.queryOne('SELECT * FROM gallery_items WHERE id = ?', [res.insertId]);
  }

  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: uploadDir,
        filename: (_req, file, cb) => {
          const safeExt = extname(file.originalname).toLowerCase() || '.jpg';
          cb(null, `photo-${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
        },
      }),
      limits: { fileSize: 8 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
          return cb(new BadRequestException('Only JPG, PNG, WEBP, and GIF images are allowed.'), false);
        }
        cb(null, true);
      },
    }),
  )
  async uploadFile(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
    @Body('title') title?: string,
    @Body('album') album?: string,
    @Body('isCover') isCover?: string,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    if (!file) throw new BadRequestException('Please attach an image file.');
    const publicBase = this.config.get<string>('BACKEND_PUBLIC_URL', 'http://localhost:4000');
    const url = `${publicBase}/uploads/${file.filename}`;
    const coverFlag = isCover === 'true' || isCover === '1' ? 1 : 0;
    if (coverFlag) {
      await this.db.execute('UPDATE gallery_items SET is_cover = 0 WHERE wedding_id = ?', [weddingId]);
    }
    const res = await this.db.execute(
      `INSERT INTO gallery_items (wedding_id, title, album, image_url, source_type, is_cover, uploaded_by)
       VALUES (?, ?, ?, ?, 'upload', ?, ?)`,
      [weddingId, title?.trim() || file.originalname, album || 'pre-wedding', url, coverFlag, user.id],
    );
    return this.db.queryOne('SELECT * FROM gallery_items WHERE id = ?', [res.insertId]);
  }

  @Delete(':id')
  async remove(
    @Param('weddingId', ParseIntPipe) weddingId: number,
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    await this.access.assertCanAccess(weddingId, user, true);
    await this.db.execute('DELETE FROM gallery_items WHERE id = ? AND wedding_id = ?', [id, weddingId]);
    return { ok: true };
  }
}
