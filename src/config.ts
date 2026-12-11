export const APP_CONFIG = {
  sheetId: '14CcwYHssfr_27d6URwh8dn2SyKw30hmtv1q-9RG1NxI',
  sheetUrl:
    'https://docs.google.com/spreadsheets/d/14CcwYHssfr_27d6URwh8dn2SyKw30hmtv1q-9RG1NxI/edit?usp=sharing',
  // Paste your deployed Google Apps Script Web App URL below after deploying apps-script/Code.gs,
  // or configure it inside the app's "Connect Sync & Comments" drawer.
  defaultAppsScriptUrl:
    import.meta.env.VITE_APPS_SCRIPT_URL ||
    'https://script.google.com/macros/s/AKfycbwIRFSpxYaxxkNWarQAnUx0NkcHRkSCjz9ZgXQ_iBtHDRNM89WfAa_dKmvTAsjQ3ig9lw/exec',
  storageKeys: {
    appsScriptUrl: 'cnf2k27_apps_script_url',
    travelerName: 'cnf2k27_traveler_name',
    favorites: 'cnf2k27_favorites',
    localFeedback: 'cnf2k27_local_feedback',
    itinerary: 'cnf2k27_itinerary_v1',
  },
};
