import { ConfigService } from '@nestjs/config';
import { LocalDisk, StorageModule } from '@nestjs/storage';

// Files are kept on this server's disk; the database holds each file's path
// relative to this folder. A relative UPLOADS_DIR is resolved from the folder
// the app is started in
export const UploadsStorageModule = StorageModule.forRootAsync({
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    default: 'uploads',
    disks: {
      uploads: new LocalDisk({
        root: config.get<string>('UPLOADS_DIR') ?? 'src/uploads',
      }),
    },
  }),
});
