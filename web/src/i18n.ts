// Single source of UI copy. Tests import this same file, so a copy change
// updates the app and its locators together instead of breaking the suite.
export type Lang = 'fr' | 'en';

export const messages = {
  fr: {
    switchLang: 'English',
    weekOf: 'Semaine du',
    schedule: 'Horaire',
    payroll: 'Paie',
    employee: 'Employé',
    role: 'Poste',
    start: 'Début',
    end: 'Fin',
    hours: 'Heures',
    total: 'Total',
    regular: 'Régulières',
    overtime: 'Supplémentaires',
    addShift: 'Ajouter un quart',
    delete: 'Supprimer',
    noShifts: 'Aucun quart cette semaine',
    errOverlap: 'Ce quart chevauche un quart existant.',
    errGeneric: 'Impossible d’enregistrer le quart :',
    loading: 'Chargement…',
    roles: { server: 'Serveur', cook: 'Cuisinier', manager: 'Gérant', dishwasher: 'Plongeur' },
  },
  en: {
    switchLang: 'Français',
    weekOf: 'Week of',
    schedule: 'Schedule',
    payroll: 'Payroll',
    employee: 'Employee',
    role: 'Role',
    start: 'Start',
    end: 'End',
    hours: 'Hours',
    total: 'Total',
    regular: 'Regular',
    overtime: 'Overtime',
    addShift: 'Add shift',
    delete: 'Delete',
    noShifts: 'No shifts this week',
    errOverlap: 'This shift overlaps an existing shift.',
    errGeneric: 'Could not save the shift:',
    loading: 'Loading…',
    roles: { server: 'Server', cook: 'Cook', manager: 'Manager', dishwasher: 'Dishwasher' },
  },
} as const;

export type Messages = (typeof messages)[Lang];
