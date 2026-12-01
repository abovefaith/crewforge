import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';

const app = configureApp(await NestFactory.create<NestExpressApplication>(AppModule));

// Behind a reverse proxy or load balancer, trust it for the client IP that the
// sign-in rate limit counts by. Example: TRUST_PROXY=1 (one proxy hop).
const trustProxy = process.env['TRUST_PROXY'];
if (trustProxy) app.set('trust proxy', /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);

app.enableCors({
  origin: (process.env['CORS_ORIGIN'] ?? 'http://localhost:4200').split(',').map((o) => o.trim()),
});
app.enableShutdownHooks();

const port = Number(process.env['PORT'] ?? 3000);
await app.listen(port);
console.log(`CrewForge API listening on http://localhost:${port}`);
