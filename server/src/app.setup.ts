import { INestApplication, ValidationPipe } from '@nestjs/common';
import { PrismaExceptionFilter } from './common/prisma-exception.filter.js';

/** Global pipes and filters, shared by main.ts and the e2e tests. */
export function configureApp<T extends INestApplication>(app: T): T {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // drop unknown fields, e.g. a client-sent `id`
      transform: true,
    }),
  );
  app.useGlobalFilters(new PrismaExceptionFilter());
  return app;
}
