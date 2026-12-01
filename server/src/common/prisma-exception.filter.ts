import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';

const KNOWN_ERRORS: Record<string, { status: HttpStatus; message: string }> = {
  // Unique constraint, e.g. two people with the same email.
  P2002: {
    status: HttpStatus.CONFLICT,
    message: 'A record with the same unique value already exists.',
  },
  // Foreign key, e.g. a skill rating that points at a skill that does not exist.
  P2003: {
    status: HttpStatus.BAD_REQUEST,
    message: 'A referenced skill, person or project does not exist.',
  },
  // The record to read, update or delete was not found.
  P2025: { status: HttpStatus.NOT_FOUND, message: 'Not found.' },
};

/** Turns Prisma database errors into the HTTP status codes a REST client expects. */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost): void {
    const known = KNOWN_ERRORS[error.code];
    if (!known) this.logger.error(`Unhandled Prisma error ${error.code}`, error.stack);

    const status = known?.status ?? HttpStatus.INTERNAL_SERVER_ERROR;
    const message = known?.message ?? 'Internal server error';
    host.switchToHttp().getResponse<Response>().status(status).json({ statusCode: status, message });
  }
}
