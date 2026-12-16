import { ConfigService } from '@nestjs/config';
import { DataSourceOptions } from 'typeorm';

/**
 * Uses DATABASE_URL when set (Railway, Render, Heroku…), otherwise the DB_* variables.
 */
export const databaseOptions = (config: ConfigService): DataSourceOptions => {
  const url = config.get<string>('DATABASE_URL');
  const common = {
    type: 'postgres' as const,
    entities: [__dirname + '/../modules/**/*.entity.{ts,js}'],
    synchronize: config.get('DB_SYNC', 'true') === 'true',
    ssl: config.get('DB_SSL') === 'true' ? { rejectUnauthorized: false } : false,
  };
  if (url) return { ...common, url };
  return {
    ...common,
    host: config.get<string>('DB_HOST', 'localhost'),
    port: Number(config.get('DB_PORT', 5432)),
    username: config.get<string>('DB_USERNAME', 'postgres'),
    password: config.get<string>('DB_PASSWORD', ''),
    database: config.get<string>('DB_NAME', 'korzinka'),
  };
};
