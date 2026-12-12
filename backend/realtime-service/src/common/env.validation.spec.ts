// Chargé par NestJS au démarrage de l'application ; ici, la validation est appelée seule.
import 'reflect-metadata';
import { validateEnvironment } from './env.validation';

const validEnvironment = {
  RABBITMQ_URL: 'amqp://billetix:secret@rabbitmq:5672',
  JWT_ACCESS_SECRET: 'un-secret-de-test-suffisamment-long-pour-passer',
  FRONTEND_URL: 'http://localhost:3000',
};

describe('validateEnvironment (realtime-service)', () => {
  it('accepte une configuration complète et la renvoie telle quelle', () => {
    expect(validateEnvironment(validEnvironment)).toBe(validEnvironment);
  });

  it("arrête le démarrage si l'adresse du site manque (origines socket.io inconnues)", () => {
    const { FRONTEND_URL: _omittedFrontendUrl, ...withoutFrontendUrl } = validEnvironment;
    expect(() => validateEnvironment(withoutFrontendUrl)).toThrow(/FRONTEND_URL/);
  });

  it('refuse un secret JWT trop court, avec un message en français', () => {
    expect(() => validateEnvironment({ ...validEnvironment, JWT_ACCESS_SECRET: 'court' })).toThrow(
      /au moins 32 caractères/,
    );
  });

  it('refuse un port hors limites', () => {
    expect(() => validateEnvironment({ ...validEnvironment, PORT: '70000' })).toThrow(/PORT/);
  });
});
