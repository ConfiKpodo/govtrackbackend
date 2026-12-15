import { ApiProperty } from '@nestjs/swagger';
import { UploadMediaDto } from './upload-media.dto.js';

// For the API documentation only: the multipart form, including the file
export class UploadMediaFormDto extends UploadMediaDto {
  @ApiProperty({ type: 'string', format: 'binary' })
  file: unknown;
}
