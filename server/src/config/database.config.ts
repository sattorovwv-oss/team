import { ConfigService } from '@nestjs/config';
import { DataSourceOptions } from 'typeorm';

export const databaseOptions = (config: ConfigService): DataSourceOptions => ({
  type: 'postgres',
  host: config.get('DB_HOST', 'localhost'),
  port: Number(config.get('DB_PORT', 5432)),
  username: config.get('DB_USERNAME', 'postgres'),
  password: config.get('DB_PASSWORD', ''),
  database: config.get('DB_NAME', 'korzinka'),
  entities: [__dirname + '/../modules/**/*.entity.{ts,js}'],
  synchronize: config.get('DB_SYNC', 'true') === 'true',
});
