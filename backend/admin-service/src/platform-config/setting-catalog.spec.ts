import { numericBoundsError, sectionOf } from './setting-catalog';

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
