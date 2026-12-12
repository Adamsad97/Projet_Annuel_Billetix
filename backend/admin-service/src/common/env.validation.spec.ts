// Chargé par NestJS au démarrage de l'application ; ici, la validation est appelée seule.
import 'reflect-metadata';
import { validateEnvironment } from './env.validation';

const validEnvironment = { DATABASE_URL: 'postgres://billetix:secret@admin-db:5432/billetix' };

describe('validateEnvironment (admin-service)', () => {
  it('accepte une configuration complète et la renvoie telle quelle', () => {
    expect(validateEnvironment(validEnvironment)).toBe(validEnvironment);
  });

  it("arrête le démarrage si l'adresse de la base manque", () => {
    expect(() => validateEnvironment({})).toThrow(/DATABASE_URL/);
  });

  it("refuse un mode d'exécution inconnu (synchronize et migrations en dépendent)", () => {
    expect(() => validateEnvironment({ ...validEnvironment, NODE_ENV: 'prod' })).toThrow(/NODE_ENV/);
  });

  it('refuse un port hors limites', () => {
    expect(() => validateEnvironment({ ...validEnvironment, PORT: '0' })).toThrow(/PORT/);
  });
});
