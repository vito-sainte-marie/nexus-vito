// Jeu fictif nommé JEU_FICTIF_ACHATS_V1 (PA-1 : Pilotage des achats). Toutes les valeurs sont inventées : aucune donnée de station, aucun nom d'article ou de personne réel.
// Les valeurs par référence sont écrites ici ; aucune valeur agrégée n'y figure (PA-2b) : couverture, besoin cumulé, solde, marge de la période et autonomie du stock sont calculés par le moteur NexusAchatsMoteur depuis les entrées (prix, quantités, stock, délais). Cohérence vérifiée par test_achats_pa1_20261215.js et test_achats_pa2b_20261216.js. Aucun réseau, aucune lecture de base, aucun identifiant de site.
(function (global) {
'use strict';
global.JEU_FICTIF_ACHATS_V1 = {
 "nom": "JEU_FICTIF_ACHATS_V1",
 "version": 1,
 "site": null,
 "delai_reel_jours": null,
 "station": "Station exemple",
 "actualisation": "2026-12-15",
 "historique_ventes_jours": 30,
 "periodes": [
  {
   "id": "mois",
   "libelle": "Mois en cours"
  },
  {
   "id": "30j",
   "libelle": "30 derniers jours"
  },
  {
   "id": "annee",
   "libelle": "Année en cours"
  }
 ],
 "categories": [
  {
   "id": "toutes",
   "libelle": "Toutes les catégories"
  },
  {
   "id": "A",
   "libelle": "Catégorie A"
  },
  {
   "id": "B",
   "libelle": "Catégorie B"
  },
  {
   "id": "C",
   "libelle": "Catégorie C"
  }
 ],
 "references": [
  {
   "id": "REF-01",
   "libelle": "Référence fictive 01",
   "categorie": "A",
   "note": "Témoin du cahier : stock initial nul, délai supposé 30 jours",
   "marge_unitaire": {
    "v": 1.5,
    "f": "mesure"
   },
   "taux_marge": {
    "v": 100,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 50,
    "f": "mesure"
   },
   "stock": 30,
   "prix_achat_ht": 1.5,
   "prix_vente_ht": 3,
   "delai_fournisseur_jours": null,
   "valeur_stock": {
    "v": 45,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 12.9,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 100,
    "achat_ht": 150,
    "ca_ht": 210,
    "ventes_attribuables": 70
   },
   "analyse": {
    "date_livraison": "2026-11-30",
    "jours_ecoules": 15,
    "ventes_observees": 35,
    "ventes_echeance": 70,
    "stock_initial": 0
   },
   "couverture": {
    "v": 140,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "fiabilite": "estime",
   "ventes_unites": {
    "mois": 70,
    "30j": 70,
    "annee": 770
   }
  },
  {
   "id": "REF-02",
   "libelle": "Référence fictive 02",
   "categorie": "A",
   "note": "",
   "marge_unitaire": {
    "v": 1.2,
    "f": "mesure"
   },
   "taux_marge": {
    "v": 50,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 33.3,
    "f": "mesure"
   },
   "stock": 60,
   "prix_achat_ht": 2.4,
   "prix_vente_ht": 3.6,
   "delai_fournisseur_jours": null,
   "valeur_stock": {
    "v": 144,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 45,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 120,
    "achat_ht": 288,
    "ca_ht": 216,
    "ventes_attribuables": 60
   },
   "analyse": {
    "date_livraison": "2026-11-30",
    "jours_ecoules": 15,
    "ventes_observees": 30,
    "ventes_echeance": 60,
    "stock_initial": 0
   },
   "couverture": {
    "v": 75,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 72,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "fiabilite": "estime",
   "ventes_unites": {
    "mois": 40,
    "30j": 40,
    "annee": 440
   }
  },
  {
   "id": "REF-03",
   "libelle": "Référence fictive 03",
   "categorie": "A",
   "note": "Prix d'achat absent",
   "marge_unitaire": {
    "v": null,
    "f": "non_disponible",
    "m": "prix_achat_absent"
   },
   "taux_marge": {
    "v": null,
    "f": "non_disponible",
    "m": "prix_achat_absent"
   },
   "taux_marque": {
    "v": null,
    "f": "non_disponible",
    "m": "prix_achat_absent"
   },
   "stock": 24,
   "prix_achat_ht": null,
   "prix_vente_ht": 2.5,
   "delai_fournisseur_jours": null,
   "valeur_stock": {
    "v": null,
    "f": "non_disponible",
    "m": "prix_achat_absent"
   },
   "autonomie_j": {
    "v": 40,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": null,
   "couverture": {
    "v": null,
    "f": "non_disponible",
    "m": "prix_achat_absent"
   },
   "besoin": {
    "v": null,
    "f": "non_disponible",
    "m": "prix_achat_absent"
   },
   "fiabilite": "non_disponible",
   "ventes_unites": {
    "mois": 18,
    "30j": 18,
    "annee": 198
   },
   "motif": "prix_achat_absent"
  },
  {
   "id": "REF-04",
   "libelle": "Référence fictive 04",
   "categorie": "A",
   "note": "Prix de vente nul",
   "marge_unitaire": {
    "v": null,
    "f": "non_disponible",
    "m": "prix_vente_nul"
   },
   "taux_marge": {
    "v": null,
    "f": "non_disponible",
    "m": "prix_vente_nul"
   },
   "taux_marque": {
    "v": null,
    "f": "non_disponible",
    "m": "prix_vente_nul"
   },
   "stock": 40,
   "prix_achat_ht": 1.1,
   "prix_vente_ht": 0,
   "delai_fournisseur_jours": null,
   "valeur_stock": {
    "v": 44,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": null,
    "f": "non_disponible",
    "h": "Aucune vente observée",
    "m": "aucune_vente_observee"
   },
   "commande": null,
   "couverture": {
    "v": null,
    "f": "non_disponible",
    "m": "prix_vente_nul"
   },
   "besoin": {
    "v": null,
    "f": "non_disponible",
    "m": "prix_vente_nul"
   },
   "fiabilite": "non_disponible",
   "ventes_unites": {
    "mois": 0,
    "30j": 0,
    "annee": 0
   },
   "motif": "prix_vente_nul"
  },
  {
   "id": "REF-05",
   "libelle": "Référence fictive 05",
   "categorie": "B",
   "note": "Stock initial écoulé d'abord (méthode à arbitrer)",
   "marge_unitaire": {
    "v": 0.8,
    "f": "mesure"
   },
   "taux_marge": {
    "v": 100,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 50,
    "f": "mesure"
   },
   "stock": 150,
   "prix_achat_ht": 0.8,
   "prix_vente_ht": 1.6,
   "delai_fournisseur_jours": null,
   "valeur_stock": {
    "v": 120,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 50,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 200,
    "achat_ht": 160,
    "ca_ht": 256,
    "ventes_attribuables": 160
   },
   "analyse": {
    "date_livraison": "2026-11-30",
    "jours_ecoules": 15,
    "ventes_observees": 80,
    "ventes_echeance": 160,
    "stock_initial": 0
   },
   "couverture": {
    "v": 160,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "fiabilite": "estime",
   "ventes_unites": {
    "mois": 90,
    "30j": 90,
    "annee": 990
   }
  },
  {
   "id": "REF-06",
   "libelle": "Référence fictive 06",
   "categorie": "B",
   "note": "",
   "marge_unitaire": {
    "v": 2.3,
    "f": "mesure"
   },
   "taux_marge": {
    "v": 71.9,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 41.8,
    "f": "mesure"
   },
   "stock": 12,
   "prix_achat_ht": 3.2,
   "prix_vente_ht": 5.5,
   "delai_fournisseur_jours": null,
   "valeur_stock": {
    "v": 38.4,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 12,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 60,
    "achat_ht": 192,
    "ca_ht": 247.5,
    "ventes_attribuables": 45
   },
   "analyse": {
    "date_livraison": "2026-11-30",
    "jours_ecoules": 15,
    "ventes_observees": 22.5,
    "ventes_echeance": 45,
    "stock_initial": 0
   },
   "couverture": {
    "v": 128.9,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "fiabilite": "estime",
   "ventes_unites": {
    "mois": 30,
    "30j": 30,
    "annee": 330
   }
  },
  {
   "id": "REF-07",
   "libelle": "Référence fictive 07",
   "categorie": "B",
   "note": "",
   "marge_unitaire": {
    "v": 2.5,
    "f": "mesure"
   },
   "taux_marge": {
    "v": 50,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 33.3,
    "f": "mesure"
   },
   "stock": 80,
   "prix_achat_ht": 5,
   "prix_vente_ht": 7.5,
   "delai_fournisseur_jours": null,
   "valeur_stock": {
    "v": 400,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 96,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 100,
    "achat_ht": 500,
    "ca_ht": 300,
    "ventes_attribuables": 40
   },
   "analyse": {
    "date_livraison": "2026-11-30",
    "jours_ecoules": 15,
    "ventes_observees": 20,
    "ventes_echeance": 40,
    "stock_initial": 0
   },
   "couverture": {
    "v": 60,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 200,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "fiabilite": "estime",
   "ventes_unites": {
    "mois": 25,
    "30j": 25,
    "annee": 275
   }
  },
  {
   "id": "REF-08",
   "libelle": "Référence fictive 08",
   "categorie": "B",
   "note": "",
   "marge_unitaire": {
    "v": 1,
    "f": "mesure"
   },
   "taux_marge": {
    "v": 52.6,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 34.5,
    "f": "mesure"
   },
   "stock": 45,
   "prix_achat_ht": 1.9,
   "prix_vente_ht": 2.9,
   "delai_fournisseur_jours": null,
   "valeur_stock": {
    "v": 85.5,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 22.5,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 90,
    "achat_ht": 171,
    "ca_ht": 203,
    "ventes_attribuables": 70
   },
   "analyse": {
    "date_livraison": "2026-11-30",
    "jours_ecoules": 15,
    "ventes_observees": 35,
    "ventes_echeance": 70,
    "stock_initial": 0
   },
   "couverture": {
    "v": 118.7,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "fiabilite": "estime",
   "ventes_unites": {
    "mois": 60,
    "30j": 60,
    "annee": 660
   }
  },
  {
   "id": "REF-09",
   "libelle": "Référence fictive 09",
   "categorie": "C",
   "note": "",
   "marge_unitaire": {
    "v": 0.6,
    "f": "mesure"
   },
   "taux_marge": {
    "v": 100,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 50,
    "f": "mesure"
   },
   "stock": 200,
   "prix_achat_ht": 0.6,
   "prix_vente_ht": 1.2,
   "delai_fournisseur_jours": 30,
   "valeur_stock": {
    "v": 120,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 50,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 240,
    "achat_ht": 144,
    "ca_ht": 180,
    "ventes_attribuables": 150
   },
   "analyse": {
    "date_livraison": "2026-11-30",
    "jours_ecoules": 15,
    "ventes_observees": 75,
    "ventes_echeance": 150,
    "stock_initial": 0
   },
   "couverture": {
    "v": 125,
    "f": "estime",
    "h": "délai fournisseur connu : 30 jours"
   },
   "besoin": {
    "v": 0,
    "f": "estime",
    "h": "délai fournisseur connu : 30 jours"
   },
   "fiabilite": "estime",
   "ventes_unites": {
    "mois": 120,
    "30j": 120,
    "annee": 1320
   }
  },
  {
   "id": "REF-10",
   "libelle": "Référence fictive 10",
   "categorie": "C",
   "note": "",
   "marge_unitaire": {
    "v": 2.8,
    "f": "mesure"
   },
   "taux_marge": {
    "v": 68.3,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 40.6,
    "f": "mesure"
   },
   "stock": 18,
   "prix_achat_ht": 4.1,
   "prix_vente_ht": 6.9,
   "delai_fournisseur_jours": 45,
   "valeur_stock": {
    "v": 73.8,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 45,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 30,
    "achat_ht": 123,
    "ca_ht": 165.6,
    "ventes_attribuables": 24
   },
   "analyse": {
    "date_livraison": "2026-11-30",
    "jours_ecoules": 15,
    "ventes_observees": 8,
    "ventes_echeance": 24,
    "stock_initial": 0
   },
   "couverture": {
    "v": 134.6,
    "f": "estime",
    "h": "délai fournisseur connu : 45 jours"
   },
   "besoin": {
    "v": 0,
    "f": "estime",
    "h": "délai fournisseur connu : 45 jours"
   },
   "fiabilite": "estime",
   "ventes_unites": {
    "mois": 12,
    "30j": 12,
    "annee": 132
   }
  },
  {
   "id": "REF-11",
   "libelle": "Référence fictive 11",
   "categorie": "C",
   "note": "",
   "marge_unitaire": {
    "v": 1.1,
    "f": "mesure"
   },
   "taux_marge": {
    "v": 50,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 33.3,
    "f": "mesure"
   },
   "stock": 95,
   "prix_achat_ht": 2.2,
   "prix_vente_ht": 3.3,
   "delai_fournisseur_jours": 30,
   "valeur_stock": {
    "v": 209,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 81.4,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 120,
    "achat_ht": 264,
    "ca_ht": 158.4,
    "ventes_attribuables": 48
   },
   "analyse": {
    "date_livraison": "2026-11-30",
    "jours_ecoules": 15,
    "ventes_observees": 24,
    "ventes_echeance": 48,
    "stock_initial": 0
   },
   "couverture": {
    "v": 60,
    "f": "estime",
    "h": "délai fournisseur connu : 30 jours"
   },
   "besoin": {
    "v": 105.6,
    "f": "estime",
    "h": "délai fournisseur connu : 30 jours"
   },
   "fiabilite": "estime",
   "ventes_unites": {
    "mois": 35,
    "30j": 35,
    "annee": 385
   }
  },
  {
   "id": "REF-12",
   "libelle": "Référence fictive 12",
   "categorie": "C",
   "note": "",
   "marge_unitaire": {
    "v": 0.95,
    "f": "mesure"
   },
   "taux_marge": {
    "v": 100,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 50,
    "f": "mesure"
   },
   "stock": 70,
   "prix_achat_ht": 0.95,
   "prix_vente_ht": 1.9,
   "delai_fournisseur_jours": 45,
   "valeur_stock": {
    "v": 66.5,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 26.3,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 100,
    "achat_ht": 95,
    "ca_ht": 180.5,
    "ventes_attribuables": 95
   },
   "analyse": {
    "date_livraison": "2026-11-30",
    "jours_ecoules": 15,
    "ventes_observees": 31.6667,
    "ventes_echeance": 95,
    "stock_initial": 0
   },
   "couverture": {
    "v": 190,
    "f": "estime",
    "h": "délai fournisseur connu : 45 jours"
   },
   "besoin": {
    "v": 0,
    "f": "estime",
    "h": "délai fournisseur connu : 45 jours"
   },
   "fiabilite": "estime",
   "ventes_unites": {
    "mois": 80,
    "30j": 80,
    "annee": 880
   }
  }
 ],
 "action": {
  "ref": "REF-07",
  "libelle": "À examiner : Référence fictive 07",
  "regle": "Choisie parce que c'est la référence qui immobilise le plus de stock parmi celles dont le prix d'achat est connu. Ce n'est pas une alerte."
 },
 "graphique": {
  "ref": "REF-01",
  "note": "Entrées seulement : la courbe, le point de couverture et l'échéance sont calculés par le moteur (serieCouverture).",
  "jours_ecoules": 15,
  "ventes_observees": 35,
  "stock_initial": 0
 },
 "simulateur": {
  "origine": {
   "quantite": 100,
   "prix_achat_ht": 1.5,
   "prix_vente_ht": 3,
   "ventes_30j": 60,
   "stock_initial": 0,
   "delai_jours": 30
  },
  "jours_periode": 30,
  "date_livraison": "2026-12-12",
  "quantites_comparees": [60, 100, 150],
  "releve_stock": {
   "quantite": 0,
   "date": "2026-12-12",
   "anciennete_j": 3,
   "fiabilite": "estime"
  }
 }
};
})(typeof window !== 'undefined' ? window : globalThis);
