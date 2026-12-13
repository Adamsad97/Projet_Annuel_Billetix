import { MigrationInterface, QueryRunner } from 'typeorm';

/** Réactive le stockage du billet PDF nominatif dans MinIO (bucket privé tickets). */
export class AddTicketPdfUrl1797300000000 implements MigrationInterface {
  name = 'AddTicketPdfUrl1797300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE tickets.tickets ADD COLUMN IF NOT EXISTS pdf_url varchar`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE tickets.tickets DROP COLUMN IF EXISTS pdf_url`);
  }
}
