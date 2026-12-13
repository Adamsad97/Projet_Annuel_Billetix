import { MigrationInterface, QueryRunner } from 'typeorm';

/** Part d'un paiement conservée par la plateforme (revente) : exclue de tout remboursement ultérieur. */
export class AddPaymentRetainedAmount1797200000000 implements MigrationInterface {
  name = 'AddPaymentRetainedAmount1797200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE payments.payments ADD COLUMN IF NOT EXISTS retained_amount numeric(10,2) NOT NULL DEFAULT 0`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE payments.payments DROP COLUMN IF EXISTS retained_amount`);
  }
}
