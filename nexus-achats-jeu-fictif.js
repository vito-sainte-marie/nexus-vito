// Jeu fictif nommé JEU_FICTIF_ACHATS_V1 (PA-1 : Pilotage des achats). Toutes les valeurs sont inventées : aucune donnée de station, aucun nom d'article ou de personne réel.
// Les valeurs affichées sont écrites ici (aucun moteur en PA-1) ; leur cohérence arithmétique est vérifiée par test_achats_pa1_20261215.js. Aucun réseau, aucune lecture de base, aucun identifiant de site.
(function (global) {
  'use strict';
  global.JEU_FICTIF_ACHATS_V1 = {
 "nom": "JEU_FICTIF_ACHATS_V1",
 "version": 1,
 "site": null,
 "station": "Station exemple",
 "actualisation": "2026-12-15",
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
    "v": 100.0,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 50.0,
    "f": "mesure"
   },
   "stock": 30,
   "valeur_stock": {
    "v": 45.0,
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
    "achat_ht": 150.0,
    "ca_ht": 210.0,
    "ventes_attribuables": 70
   },
   "couverture": {
    "v": 140.0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 0.0,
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
    "v": 50.0,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 33.3,
    "f": "mesure"
   },
   "stock": 60,
   "valeur_stock": {
    "v": 144.0,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 45.0,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 120,
    "achat_ht": 288.0,
    "ca_ht": 216.0,
    "ventes_attribuables": 60
   },
   "couverture": {
    "v": 75.0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 72.0,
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
    "f": "non_disponible"
   },
   "taux_marge": {
    "v": null,
    "f": "non_disponible"
   },
   "taux_marque": {
    "v": null,
    "f": "non_disponible"
   },
   "stock": 24,
   "valeur_stock": {
    "v": null,
    "f": "non_disponible"
   },
   "autonomie_j": {
    "v": 40.0,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": null,
   "couverture": {
    "v": null,
    "f": "non_disponible"
   },
   "besoin": {
    "v": null,
    "f": "non_disponible"
   },
   "fiabilite": "non_disponible",
   "ventes_unites": {
    "mois": 18,
    "30j": 18,
    "annee": 198
   }
  },
  {
   "id": "REF-04",
   "libelle": "Référence fictive 04",
   "categorie": "A",
   "note": "Prix de vente nul",
   "marge_unitaire": {
    "v": null,
    "f": "non_disponible"
   },
   "taux_marge": {
    "v": null,
    "f": "non_disponible"
   },
   "taux_marque": {
    "v": null,
    "f": "non_disponible"
   },
   "stock": 40,
   "valeur_stock": {
    "v": 44.0,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": null,
    "f": "non_disponible",
    "h": "Aucune vente observée"
   },
   "commande": null,
   "couverture": {
    "v": null,
    "f": "non_disponible"
   },
   "besoin": {
    "v": null,
    "f": "non_disponible"
   },
   "fiabilite": "non_disponible",
   "ventes_unites": {
    "mois": 0,
    "30j": 0,
    "annee": 0
   }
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
    "v": 100.0,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 50.0,
    "f": "mesure"
   },
   "stock": 150,
   "valeur_stock": {
    "v": 120.0,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 50.0,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 200,
    "achat_ht": 160.0,
    "ca_ht": 256.0,
    "ventes_attribuables": 160
   },
   "couverture": {
    "v": 160.0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 0.0,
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
   "valeur_stock": {
    "v": 38.4,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 12.0,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 60,
    "achat_ht": 192.0,
    "ca_ht": 247.5,
    "ventes_attribuables": 45
   },
   "couverture": {
    "v": 128.9,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 0.0,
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
    "v": 50.0,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 33.3,
    "f": "mesure"
   },
   "stock": 80,
   "valeur_stock": {
    "v": 400.0,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 96.0,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 100,
    "achat_ht": 500.0,
    "ca_ht": 300.0,
    "ventes_attribuables": 40
   },
   "couverture": {
    "v": 60.0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 200.0,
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
    "v": 1.0,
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
    "achat_ht": 171.0,
    "ca_ht": 203.0,
    "ventes_attribuables": 70
   },
   "couverture": {
    "v": 118.7,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 0.0,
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
    "v": 100.0,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 50.0,
    "f": "mesure"
   },
   "stock": 200,
   "valeur_stock": {
    "v": 120.0,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 50.0,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 240,
    "achat_ht": 144.0,
    "ca_ht": 180.0,
    "ventes_attribuables": 150
   },
   "couverture": {
    "v": 125.0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 0.0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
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
   "valeur_stock": {
    "v": 73.8,
    "f": "estime",
    "h": "stock théorique"
   },
   "autonomie_j": {
    "v": 45.0,
    "f": "estime",
    "h": "rythme des 30 derniers jours"
   },
   "commande": {
    "quantite": 30,
    "achat_ht": 123.0,
    "ca_ht": 165.6,
    "ventes_attribuables": 24
   },
   "couverture": {
    "v": 134.6,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 0.0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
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
    "v": 50.0,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 33.3,
    "f": "mesure"
   },
   "stock": 95,
   "valeur_stock": {
    "v": 209.0,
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
    "achat_ht": 264.0,
    "ca_ht": 158.4,
    "ventes_attribuables": 48
   },
   "couverture": {
    "v": 60.0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 105.6,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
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
    "v": 100.0,
    "f": "mesure"
   },
   "taux_marque": {
    "v": 50.0,
    "f": "mesure"
   },
   "stock": 70,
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
    "achat_ht": 95.0,
    "ca_ht": 180.5,
    "ventes_attribuables": 95
   },
   "couverture": {
    "v": 190.0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "besoin": {
    "v": 0.0,
    "f": "estime",
    "h": "délai fournisseur supposé : 30 jours"
   },
   "fiabilite": "estime",
   "ventes_unites": {
    "mois": 80,
    "30j": 80,
    "annee": 880
   }
  }
 ],
 "agregats": {
  "toutes": {
   "periodes": {
    "mois": {
     "marge_brute": {
      "v": 636.6,
      "f": "estime",
      "h": "Références sans prix exploitable exclues"
     }
    },
    "30j": {
     "marge_brute": {
      "v": 636.6,
      "f": "estime",
      "h": "Références sans prix exploitable exclues"
     }
    },
    "annee": {
     "marge_brute": {
      "v": 7002.6,
      "f": "estime",
      "h": "Références sans prix exploitable exclues"
     }
    }
   },
   "commun": {
    "valeur_stock": {
     "v": 1346.2,
     "f": "estime",
     "h": "stock théorique; références sans prix d'achat exclues"
    },
    "couverture": {
     "v": 101.4,
     "f": "estime",
     "h": "délai fournisseur supposé : 30 jours"
    },
    "besoin": {
     "v": 377.6,
     "f": "estime",
     "h": "délai fournisseur supposé : 30 jours"
    }
   }
  },
  "A": {
   "periodes": {
    "mois": {
     "marge_brute": {
      "v": 153.0,
      "f": "estime",
      "h": "Références sans prix exploitable exclues"
     }
    },
    "30j": {
     "marge_brute": {
      "v": 153.0,
      "f": "estime",
      "h": "Références sans prix exploitable exclues"
     }
    },
    "annee": {
     "marge_brute": {
      "v": 1683.0,
      "f": "estime",
      "h": "Références sans prix exploitable exclues"
     }
    }
   },
   "commun": {
    "valeur_stock": {
     "v": 233.0,
     "f": "estime",
     "h": "stock théorique; références sans prix d'achat exclues"
    },
    "couverture": {
     "v": 97.3,
     "f": "estime",
     "h": "délai fournisseur supposé : 30 jours"
    },
    "besoin": {
     "v": 72.0,
     "f": "estime",
     "h": "délai fournisseur supposé : 30 jours"
    }
   }
  },
  "B": {
   "periodes": {
    "mois": {
     "marge_brute": {
      "v": 263.5,
      "f": "mesure"
     }
    },
    "30j": {
     "marge_brute": {
      "v": 263.5,
      "f": "mesure"
     }
    },
    "annee": {
     "marge_brute": {
      "v": 2898.5,
      "f": "mesure"
     }
    }
   },
   "commun": {
    "valeur_stock": {
     "v": 643.9,
     "f": "estime",
     "h": "stock théorique"
    },
    "couverture": {
     "v": 98.4,
     "f": "estime",
     "h": "délai fournisseur supposé : 30 jours"
    },
    "besoin": {
     "v": 200.0,
     "f": "estime",
     "h": "délai fournisseur supposé : 30 jours"
    }
   }
  },
  "C": {
   "periodes": {
    "mois": {
     "marge_brute": {
      "v": 220.1,
      "f": "mesure"
     }
    },
    "30j": {
     "marge_brute": {
      "v": 220.1,
      "f": "mesure"
     }
    },
    "annee": {
     "marge_brute": {
      "v": 2421.1,
      "f": "mesure"
     }
    }
   },
   "commun": {
    "valeur_stock": {
     "v": 469.3,
     "f": "estime",
     "h": "stock théorique"
    },
    "couverture": {
     "v": 109.3,
     "f": "estime",
     "h": "délai fournisseur supposé : 30 jours"
    },
    "besoin": {
     "v": 105.6,
     "f": "estime",
     "h": "délai fournisseur supposé : 30 jours"
    }
   }
  }
 },
 "action": {
  "ref": "REF-07",
  "libelle": "À examiner : Référence fictive 07",
  "regle": "Choisie parce que c'est la référence qui immobilise le plus de stock parmi celles dont le prix d'achat est connu. Ce n'est pas une alerte."
 },
 "graphique": {
  "ref": "REF-01",
  "achat_ht": 150.0,
  "echeance_jour": 30,
  "aujourdhui_jour": 15,
  "points": [
   {
    "j": 0,
    "ca": 0.0,
    "realise": true
   },
   {
    "j": 5,
    "ca": 36.0,
    "realise": true
   },
   {
    "j": 10,
    "ca": 72.0,
    "realise": true
   },
   {
    "j": 15,
    "ca": 114.0,
    "realise": true
   },
   {
    "j": 20,
    "ca": 156.0,
    "realise": false
   },
   {
    "j": 25,
    "ca": 183.0,
    "realise": false
   },
   {
    "j": 30,
    "ca": 210.0,
    "realise": false
   }
  ],
  "point_couverture": {
   "j": 19,
   "ca": 150.0,
   "texte": "Couverture commerciale atteinte vers le 19e jour"
  }
 },
 "simulateur": {
  "origine": {
   "quantite": 100,
   "prix_achat_ht": 1.5,
   "prix_vente_ht": 3.0,
   "ventes_30j": 60,
   "stock_initial": 0,
   "delai_jours": 30
  },
  "scenarios": {
   "60": {
    "points": [
     {
      "j": 0,
      "ca": 0.0
     },
     {
      "j": 5,
      "ca": 30.0
     },
     {
      "j": 10,
      "ca": 60.0
     },
     {
      "j": 15,
      "ca": 90.0
     },
     {
      "j": 20,
      "ca": 120.0
     },
     {
      "j": 25,
      "ca": 150.0
     },
     {
      "j": 30,
      "ca": 180.0
     }
    ],
    "point_couverture": {
     "j": 15.0,
     "ca": 90.0
    },
    "quantite": 60,
    "achat_ht": 90.0,
    "ca_ht_30j": 180.0,
    "couverture": 200.0,
    "marge_realisee": 90.0,
    "stock_restant": 0,
    "valeur_restante": 0.0,
    "besoin_residuel": 0.0
   },
   "100": {
    "points": [
     {
      "j": 0,
      "ca": 0.0
     },
     {
      "j": 5,
      "ca": 30.0
     },
     {
      "j": 10,
      "ca": 60.0
     },
     {
      "j": 15,
      "ca": 90.0
     },
     {
      "j": 20,
      "ca": 120.0
     },
     {
      "j": 25,
      "ca": 150.0
     },
     {
      "j": 30,
      "ca": 180.0
     }
    ],
    "point_couverture": {
     "j": 25.0,
     "ca": 150.0
    },
    "quantite": 100,
    "achat_ht": 150.0,
    "ca_ht_30j": 180.0,
    "couverture": 120.0,
    "marge_realisee": 90.0,
    "stock_restant": 40,
    "valeur_restante": 60.0,
    "besoin_residuel": 0.0
   },
   "150": {
    "points": [
     {
      "j": 0,
      "ca": 0.0
     },
     {
      "j": 5,
      "ca": 30.0
     },
     {
      "j": 10,
      "ca": 60.0
     },
     {
      "j": 15,
      "ca": 90.0
     },
     {
      "j": 20,
      "ca": 120.0
     },
     {
      "j": 25,
      "ca": 150.0
     },
     {
      "j": 30,
      "ca": 180.0
     }
    ],
    "point_couverture": null,
    "quantite": 150,
    "achat_ht": 225.0,
    "ca_ht_30j": 180.0,
    "couverture": 80.0,
    "marge_realisee": 90.0,
    "stock_restant": 90,
    "valeur_restante": 135.0,
    "besoin_residuel": 45.0
   }
  }
 }
};
})(typeof window !== 'undefined' ? window : globalThis);
