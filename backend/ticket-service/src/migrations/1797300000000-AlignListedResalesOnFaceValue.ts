import { MigrationInterface, QueryRunner } from 'typeorm';

/** Annonces encore en vente : prix ramené au prix initial du billet (le vendeur ne choisit plus le prix). */
export class AlignListedResalesOnFaceValue1797300000000 implements MigrationInterface {
  name = 'AlignListedResalesOnFaceValue1797300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE tickets.ticket_resales AS resale
      SET resale_price = ticket.unit_price_ttc
      FROM tickets.tickets AS ticket
      WHERE ticket.id::text = resale.ticket_id::text
        AND resale.status = 'LISTED'
        AND resale.resale_price <> ticket.unit_price_ttc`);
  }

  public async down(): Promise<void> {
    // Les anciens prix choisis par les vendeurs ne sont pas conservés : rien à restaurer.
  }
}
