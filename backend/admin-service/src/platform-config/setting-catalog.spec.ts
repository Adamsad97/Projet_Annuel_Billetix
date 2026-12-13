import { MAINTENANCE_MESSAGE_MAX_LENGTH, numericBoundsError, sectionOf, textValueError } from './setting-catalog';

describe('numericBoundsError', () => {
  it('accepte une taille de page entière entre 1 et 50', () => {
    expect(numericBoundsError('list_page_size', 5)).toBeNull();
    expect(numericBoundsError('list_page_size', 1)).toBeNull();
    expect(numericBoundsError('list_page_size', 50)).toBeNull();
  });

  it('refuse une taille de page nulle, décimale ou trop grande', () => {
    expect(numericBoundsError('list_page_size', 0)).toMatch(/entre 1 et 50/);
    expect(numericBoundsError('list_page_size', 2.5)).toMatch(/entre 1 et 50/);
    expect(numericBoundsError('list_page_size', 51)).toMatch(/entre 1 et 50/);
  });

  it('borne la conservation des IP entre 30 et 365 jours', () => {
    expect(numericBoundsError('ip_retention_days', 180)).toBeNull();
    expect(numericBoundsError('ip_retention_days', 10)).toMatch(/30 au minimum/);
    expect(numericBoundsError('ip_retention_days', 400)).toMatch(/365 jours au maximum/);
  });
});

describe('sectionOf', () => {
  it('range la taille de page dans « Affichage », ouverte à tous les admins', () => {
    expect(sectionOf('list_page_size')).toEqual({ id: 'display', super_admin_only: false });
  });

  it('range la conservation des IP dans « Sécurité », réservée au super admin', () => {
    expect(sectionOf('ip_retention_days')).toEqual({ id: 'security', super_admin_only: true });
  });
});

describe('textValueError', () => {
  it('accepte une date de retour ISO 8601 ou vide', () => {
    expect(textValueError('maintenance_end_at', '2026-12-31T18:00:00.000Z')).toBeNull();
    expect(textValueError('maintenance_end_at', '')).toBeNull();
  });

  it('refuse une date de retour illisible', () => {
    expect(textValueError('maintenance_end_at', 'demain soir')).toMatch(/ISO 8601/);
  });

  it('limite la longueur du message de maintenance', () => {
    expect(textValueError('maintenance_message', 'Mise à jour en cours.')).toBeNull();
    expect(textValueError('maintenance_message', 'a'.repeat(MAINTENANCE_MESSAGE_MAX_LENGTH + 1))).toMatch(/au maximum/);
  });

  it('laisse libres les autres réglages texte', () => {
    expect(textValueError('platform_address', 'n\'importe quoi')).toBeNull();
  });
});

describe('section maintenance', () => {
  it('est ouverte à tous les admins', () => {
    expect(sectionOf('maintenance_mode')).toEqual({ id: 'maintenance', super_admin_only: false });
  });
});
