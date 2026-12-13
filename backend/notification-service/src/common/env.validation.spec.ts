// Chargé par NestJS au démarrage de l'application ; ici, la validation est appelée seule.
import 'reflect-metadata';
import { validateEnvironment } from './env.validation';

const validEnvironment = {
  RABBITMQ_URL: 'amqp://billetix:secret@rabbitmq:5672',
  FRONTEND_URL: 'http://localhost:3000',
  SMTP_HOST: 'mailpit',
  SMTP_PORT: '1025',
  EMAIL_FROM: 'noreply@billetix.example',
};

describe('validateEnvironment (notification-service)', () => {
  it('accepte une configuration complète et la renvoie telle quelle', () => {
    expect(validateEnvironment(validEnvironment)).toBe(validEnvironment);
  });

  it('arrête le démarrage sans serveur SMTP : aucun email ne pourrait partir', () => {
    const { SMTP_HOST: _omittedSmtpHost, ...withoutSmtpHost } = validEnvironment;
    expect(() => validateEnvironment(withoutSmtpHost)).toThrow(/SMTP_HOST/);
  });

  it("refuse une adresse d'expéditeur invalide, avec un message en français", () => {
    expect(() => validateEnvironment({ ...validEnvironment, EMAIL_FROM: 'pas-une-adresse' })).toThrow(
      /EMAIL_FROM doit être une adresse email valide/,
    );
  });

  it('refuse un port SMTP hors limites', () => {
    expect(() => validateEnvironment({ ...validEnvironment, SMTP_PORT: '99999' })).toThrow(/SMTP_PORT/);
  });
});
