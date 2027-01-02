// Informations légales affichées sur le site. À compléter avant toute mise en ligne
// commerciale : elles sont obligatoires en France (article 1-1 de la LCEN).
const todo = (what: string) => `[À compléter : ${what}]`;

export const LEGAL = {
  company: process.env.LEGAL_COMPANY || todo("raison sociale ou nom de l'éditeur"),
  form: process.env.LEGAL_FORM || todo("forme juridique et capital"),
  registration: process.env.LEGAL_REGISTRATION || todo("SIREN / RCS"),
  vat: process.env.LEGAL_VAT || todo("numéro de TVA, ou mention de franchise"),
  address: process.env.LEGAL_ADDRESS || todo("adresse du siège"),
  phone: process.env.LEGAL_PHONE || todo("téléphone"),
  director: process.env.LEGAL_DIRECTOR || todo("directeur de la publication"),
  email: process.env.CONTACT_EMAIL || "",
};
export const contactEmail = LEGAL.email || todo("adresse e-mail de contact");
