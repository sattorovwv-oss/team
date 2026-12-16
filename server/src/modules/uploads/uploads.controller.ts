import { BadRequestException, Controller, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBadRequestResponse, ApiBody, ApiConsumes, ApiCreatedResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { AdminOnly } from '../../common/decorators';
import { ErrorResponseDto } from '../../common/dto/responses.dto';

class UploadResponseDto {
  @ApiProperty({ example: '/uploads/3f2b9c1e-....jpg', description: 'Put this in product `images`, banner `image`, etc.' }) url: string;
  @ApiProperty({ example: 'milk.jpg' }) originalName: string;
  @ApiProperty({ example: 84512 }) size: number;
  @ApiProperty({ example: 'image/jpeg' }) mimeType: string;
}

const ALLOWED = /^image\/(jpeg|png|webp|gif|svg\+xml)$/;

@ApiTags('Uploads')
@Controller('uploads')
export class UploadsController {
  @Post()
  @AdminOnly()
  @ApiOperation({ summary: '[Admin] Upload an image', description: 'jpg, png, webp, gif or svg — up to 5 MB. Served back at the returned `url`.' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @ApiCreatedResponse({ type: UploadResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: 'uploads',
        filename: (_req, file, cb) => cb(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`),
      }),
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) =>
        ALLOWED.test(file.mimetype) ? cb(null, true) : cb(new BadRequestException('Only image files are allowed'), false),
    }),
  )
  upload(@UploadedFile() file: Express.Multer.File): UploadResponseDto {
    if (!file) throw new BadRequestException('Send the image in the "file" field');
    return { url: `/uploads/${file.filename}`, originalName: file.originalname, size: file.size, mimeType: file.mimetype };
  }
}
