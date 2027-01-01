# Annexe A3 : contrastes WCAG 2.2 AA calculés sur les jetons réels

Méthode : luminance relative WCAG 2.x, rapport (L1+0,05)/(L2+0,05), script `/tmp/contraste.py` reproduit en fin de fichier. Seuils : 4,5:1 texte courant, 3:1 grand texte et composants. Valeurs des jetons : Tempo `NEXUS-Tempo-v2.html:27-41`, Cockpit `NEXUS-Cockpit-v2.html:28-49` et `nexus-theme.js:44-60` (Jour). Le rouge de Tempo n existe pas : le rouge de Cockpit est repris pour les deux thèmes.

| Mesure | Avant-plan | Fond | Rapport | Seuil | Verdict |
|---|---|---|---|---|---|
| Tempo Nuit : text sur bg | #EDF1F5 | #07131E | 16.51:1 | 4.5 | OK |
| Tempo Nuit : text sur panel | #EDF1F5 | #0D202E | 14.65:1 | 4.5 | OK |
| Tempo Nuit : text sur raised | #EDF1F5 | #0F2433 | 14.01:1 | 4.5 | OK |
| Tempo Nuit : mid sur bg | #9AA8B6 | #07131E | 7.72:1 | 4.5 | OK |
| Tempo Nuit : mid sur panel | #9AA8B6 | #0D202E | 6.85:1 | 4.5 | OK |
| Tempo Nuit : mid sur raised | #9AA8B6 | #0F2433 | 6.55:1 | 4.5 | OK |
| Tempo Nuit : cyan sur bg | #24D8E3 | #07131E | 10.71:1 | 4.5 | OK |
| Tempo Nuit : cyan sur panel | #24D8E3 | #0D202E | 9.51:1 | 4.5 | OK |
| Tempo Nuit : cyan sur raised | #24D8E3 | #0F2433 | 9.09:1 | 4.5 | OK |
| Tempo Nuit : green sur bg | #29C98A | #07131E | 8.76:1 | 4.5 | OK |
| Tempo Nuit : green sur panel | #29C98A | #0D202E | 7.77:1 | 4.5 | OK |
| Tempo Nuit : green sur raised | #29C98A | #0F2433 | 7.43:1 | 4.5 | OK |
| Tempo Nuit : amber sur bg | #F5A12A | #07131E | 8.93:1 | 4.5 | OK |
| Tempo Nuit : amber sur panel | #F5A12A | #0D202E | 7.93:1 | 4.5 | OK |
| Tempo Nuit : amber sur raised | #F5A12A | #0F2433 | 7.58:1 | 4.5 | OK |
| Tempo Nuit : piste sur bg | #22C7B8 | #07131E | 8.86:1 | 4.5 | OK |
| Tempo Nuit : piste sur panel | #22C7B8 | #0D202E | 7.86:1 | 4.5 | OK |
| Tempo Nuit : piste sur raised | #22C7B8 | #0F2433 | 7.52:1 | 4.5 | OK |
| Tempo Nuit : boutique sur bg | #C47A55 | #07131E | 5.59:1 | 4.5 | OK |
| Tempo Nuit : boutique sur panel | #C47A55 | #0D202E | 4.96:1 | 4.5 | OK |
| Tempo Nuit : boutique sur raised | #C47A55 | #0F2433 | 4.74:1 | 4.5 | OK |
| Tempo Nuit : fdj sur bg | #A18BF2 | #07131E | 6.68:1 | 4.5 | OK |
| Tempo Nuit : fdj sur panel | #A18BF2 | #0D202E | 5.93:1 | 4.5 | OK |
| Tempo Nuit : fdj sur raised | #A18BF2 | #0F2433 | 5.67:1 | 4.5 | OK |
| Tempo Nuit : bordure line sur panel (composant 3:1) | #254354 | #0D202E | 1.59:1 | 3 | ÉCHEC |
| Cockpit Nuit : text sur bg | #EDF1F5 | #0B0F14 | 16.93:1 | 4.5 | OK |
| Cockpit Nuit : text sur panel | #EDF1F5 | #141B22 | 15.3:1 | 4.5 | OK |
| Cockpit Nuit : text sur raised | #EDF1F5 | #1A222C | 14.13:1 | 4.5 | OK |
| Cockpit Nuit : mid sur bg | #8A96A5 | #0B0F14 | 6.39:1 | 4.5 | OK |
| Cockpit Nuit : mid sur panel | #8A96A5 | #141B22 | 5.78:1 | 4.5 | OK |
| Cockpit Nuit : mid sur raised | #8A96A5 | #1A222C | 5.34:1 | 4.5 | OK |
| Cockpit Nuit : dim sur bg | #57626F | #0B0F14 | 3.1:1 | 4.5 | ÉCHEC |
| Cockpit Nuit : dim sur panel | #57626F | #141B22 | 2.8:1 | 4.5 | ÉCHEC |
| Cockpit Nuit : dim sur raised | #57626F | #1A222C | 2.58:1 | 4.5 | ÉCHEC |
| Cockpit Nuit : cyan sur bg | #4FC3D9 | #0B0F14 | 9.28:1 | 4.5 | OK |
| Cockpit Nuit : cyan sur panel | #4FC3D9 | #141B22 | 8.38:1 | 4.5 | OK |
| Cockpit Nuit : cyan sur raised | #4FC3D9 | #1A222C | 7.75:1 | 4.5 | OK |
| Cockpit Nuit : green sur bg | #34D399 | #0B0F14 | 10.0:1 | 4.5 | OK |
| Cockpit Nuit : green sur panel | #34D399 | #141B22 | 9.03:1 | 4.5 | OK |
| Cockpit Nuit : green sur raised | #34D399 | #1A222C | 8.34:1 | 4.5 | OK |
| Cockpit Nuit : amber sur bg | #F5A623 | #0B0F14 | 9.48:1 | 4.5 | OK |
| Cockpit Nuit : amber sur panel | #F5A623 | #141B22 | 8.57:1 | 4.5 | OK |
| Cockpit Nuit : amber sur raised | #F5A623 | #1A222C | 7.91:1 | 4.5 | OK |
| Cockpit Nuit : red sur bg | #F0575A | #0B0F14 | 5.69:1 | 4.5 | OK |
| Cockpit Nuit : red sur panel | #F0575A | #141B22 | 5.14:1 | 4.5 | OK |
| Cockpit Nuit : red sur raised | #F0575A | #1A222C | 4.75:1 | 4.5 | OK |
| Cockpit Nuit : gold sur bg | #D4AF37 | #0B0F14 | 9.14:1 | 4.5 | OK |
| Cockpit Nuit : gold sur panel | #D4AF37 | #141B22 | 8.26:1 | 4.5 | OK |
| Cockpit Nuit : gold sur raised | #D4AF37 | #1A222C | 7.63:1 | 4.5 | OK |
| Cockpit Nuit : bordure hairline sur panel (composant 3:1) | #242E38 | #141B22 | 1.26:1 | 3 | ÉCHEC |
| Tempo Jour : text sur bg | #0F172A | #F4F6F8 | 16.48:1 | 4.5 | OK |
| Tempo Jour : text sur panel | #0F172A | #FFFFFF | 17.85:1 | 4.5 | OK |
| Tempo Jour : text sur raised | #0F172A | #EEF2F5 | 15.86:1 | 4.5 | OK |
| Tempo Jour : mid sur bg | #475569 | #F4F6F8 | 6.99:1 | 4.5 | OK |
| Tempo Jour : mid sur panel | #475569 | #FFFFFF | 7.58:1 | 4.5 | OK |
| Tempo Jour : mid sur raised | #475569 | #EEF2F5 | 6.73:1 | 4.5 | OK |
| Tempo Jour : cyan sur bg | #0B7285 | #F4F6F8 | 5.16:1 | 4.5 | OK |
| Tempo Jour : cyan sur panel | #0B7285 | #FFFFFF | 5.59:1 | 4.5 | OK |
| Tempo Jour : cyan sur raised | #0B7285 | #EEF2F5 | 4.96:1 | 4.5 | OK |
| Tempo Jour : green sur bg | #047857 | #F4F6F8 | 5.06:1 | 4.5 | OK |
| Tempo Jour : green sur panel | #047857 | #FFFFFF | 5.48:1 | 4.5 | OK |
| Tempo Jour : green sur raised | #047857 | #EEF2F5 | 4.87:1 | 4.5 | OK |
| Tempo Jour : amber sur bg | #B45309 | #F4F6F8 | 4.64:1 | 4.5 | OK |
| Tempo Jour : amber sur panel | #B45309 | #FFFFFF | 5.02:1 | 4.5 | OK |
| Tempo Jour : amber sur raised | #B45309 | #EEF2F5 | 4.46:1 | 4.5 | ÉCHEC |
| Tempo Jour : piste sur bg | #0F766E | #F4F6F8 | 5.05:1 | 4.5 | OK |
| Tempo Jour : piste sur panel | #0F766E | #FFFFFF | 5.47:1 | 4.5 | OK |
| Tempo Jour : piste sur raised | #0F766E | #EEF2F5 | 4.86:1 | 4.5 | OK |
| Tempo Jour : boutique sur bg | #7A4A3A | #F4F6F8 | 6.76:1 | 4.5 | OK |
| Tempo Jour : boutique sur panel | #7A4A3A | #FFFFFF | 7.32:1 | 4.5 | OK |
| Tempo Jour : boutique sur raised | #7A4A3A | #EEF2F5 | 6.5:1 | 4.5 | OK |
| Tempo Jour : fdj sur bg | #6246C9 | #F4F6F8 | 5.99:1 | 4.5 | OK |
| Tempo Jour : fdj sur panel | #6246C9 | #FFFFFF | 6.48:1 | 4.5 | OK |
| Tempo Jour : fdj sur raised | #6246C9 | #EEF2F5 | 5.76:1 | 4.5 | OK |
| Tempo Jour : bordure line sur panel (composant 3:1) | #D5DCE3 | #FFFFFF | 1.38:1 | 3 | ÉCHEC |
| Cockpit Jour : text sur bg | #0F172A | #F4F6F8 | 16.48:1 | 4.5 | OK |
| Cockpit Jour : text sur panel | #0F172A | #FFFFFF | 17.85:1 | 4.5 | OK |
| Cockpit Jour : text sur raised | #0F172A | #EEF2F5 | 15.86:1 | 4.5 | OK |
| Cockpit Jour : mid sur bg | #475569 | #F4F6F8 | 6.99:1 | 4.5 | OK |
| Cockpit Jour : mid sur panel | #475569 | #FFFFFF | 7.58:1 | 4.5 | OK |
| Cockpit Jour : mid sur raised | #475569 | #EEF2F5 | 6.73:1 | 4.5 | OK |
| Cockpit Jour : dim sur bg | #56657A | #F4F6F8 | 5.48:1 | 4.5 | OK |
| Cockpit Jour : dim sur panel | #56657A | #FFFFFF | 5.94:1 | 4.5 | OK |
| Cockpit Jour : dim sur raised | #56657A | #EEF2F5 | 5.27:1 | 4.5 | OK |
| Cockpit Jour : cyan sur bg | #0B7285 | #F4F6F8 | 5.16:1 | 4.5 | OK |
| Cockpit Jour : cyan sur panel | #0B7285 | #FFFFFF | 5.59:1 | 4.5 | OK |
| Cockpit Jour : cyan sur raised | #0B7285 | #EEF2F5 | 4.96:1 | 4.5 | OK |
| Cockpit Jour : green sur bg | #047857 | #F4F6F8 | 5.06:1 | 4.5 | OK |
| Cockpit Jour : green sur panel | #047857 | #FFFFFF | 5.48:1 | 4.5 | OK |
| Cockpit Jour : green sur raised | #047857 | #EEF2F5 | 4.87:1 | 4.5 | OK |
| Cockpit Jour : amber sur bg | #B45309 | #F4F6F8 | 4.64:1 | 4.5 | OK |
| Cockpit Jour : amber sur panel | #B45309 | #FFFFFF | 5.02:1 | 4.5 | OK |
| Cockpit Jour : amber sur raised | #B45309 | #EEF2F5 | 4.46:1 | 4.5 | ÉCHEC |
| Cockpit Jour : red sur bg | #B91C1C | #F4F6F8 | 5.97:1 | 4.5 | OK |
| Cockpit Jour : red sur panel | #B91C1C | #FFFFFF | 6.47:1 | 4.5 | OK |
| Cockpit Jour : red sur raised | #B91C1C | #EEF2F5 | 5.75:1 | 4.5 | OK |
| Cockpit Jour : gold sur bg | #8A6A00 | #F4F6F8 | 4.68:1 | 4.5 | OK |
| Cockpit Jour : gold sur panel | #8A6A00 | #FFFFFF | 5.07:1 | 4.5 | OK |
| Cockpit Jour : gold sur raised | #8A6A00 | #EEF2F5 | 4.5:1 | 4.5 | OK |
| Cockpit Jour : bordure hairline sur panel (composant 3:1) | #D5DCE3 | #FFFFFF | 1.38:1 | 3 | ÉCHEC |

## Lecture

- Tous les textes de Tempo passent 4,5:1 sur ses trois surfaces, sauf **ambre Jour sur raised (4,46:1)** : à ne pas utiliser pour du texte courant sur `--t-raised` en Jour (corrigeable en réalisation par un ambre un peu plus sombre, à arbitrer ; sur panel il passe).
- Cockpit Nuit : **le texte atténué `--text-dim` (#57626F) échoue partout (2,58 à 3,10:1)**. Il doit disparaître du texte lu, ou être remplacé par `--t-mid`.
- Les bordures (Tempo Nuit 1,59:1 ; Cockpit Nuit 1,26:1 ; Jour 1,38:1) sont sous 3:1 : c est admis pour une bordure purement décorative (le contenu est identifiable sans elle), pas pour un contrôle dont la bordure serait le seul repère. Les contrôles interactifs de la maquette portent donc un texte et une forme, jamais la bordure seule.
- Cockpit Nuit garde ses rapports de texte courant au-dessus de 4,5:1 (voir le tableau) ; le gain de la convergence est d abord visuel (surfaces bleu nuit de Tempo), pas un correctif d accessibilité, sauf pour `--text-dim`.

## Script

```python
def lum(h):
    h=h.lstrip('#'); r,g,b=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    f=lambda c: c/12.92 if c<=0.03928 else ((c+0.055)/1.055)**2.4
    return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)
def cr(a,b):
    la,lb=lum(a),lum(b); 
    if la<lb: la,lb=lb,la
    return (la+0.05)/(lb+0.05)
T={'Nuit':dict(bg='#07131E',panel='#0D202E',raised='#0F2433',line='#254354',text='#EDF1F5',mid='#9AA8B6',cyan='#24D8E3',green='#29C98A',amber='#F5A12A',piste='#22C7B8',boutique='#C47A55',fdj='#A18BF2',red='#F0575A'),
   'Jour':dict(bg='#F4F6F8',panel='#FFFFFF',raised='#EEF2F5',line='#D5DCE3',text='#0F172A',mid='#475569',cyan='#0B7285',green='#047857',amber='#B45309',piste='#0F766E',boutique='#7A4A3A',fdj='#6246C9',red='#B91C1C')}
C={'Nuit':dict(bg='#0B0F14',panel='#141B22',raised='#1A222C',line='#242E38',text='#EDF1F5',mid='#8A96A5',dim='#57626F',cyan='#4FC3D9',green='#34D399',amber='#F5A623',red='#F0575A',gold='#D4AF37'),
   'Jour':dict(bg='#F4F6F8',panel='#FFFFFF',raised='#EEF2F5',line='#D5DCE3',text='#0F172A',mid='#475569',dim='#56657A',cyan='#0B7285',green='#047857',amber='#B45309',red='#B91C1C',gold='#8A6A00')}
import sys
out=[]
def row(nom,fg,bg,t,seuil):
    r=cr(fg,bg); out.append((nom,fg,bg,round(r,2),seuil,'OK' if r>=seuil else 'ÉCHEC'))
for th in ('Nuit','Jour'):
    t=T[th]
    for fgn in ('text','mid','cyan','green','amber','piste','boutique','fdj'):
        for bgn in ('bg','panel','raised'):
            row(f'Tempo {th} : {fgn} sur {bgn}',t[fgn],t[bgn],th,4.5)
    row(f'Tempo {th} : bordure line sur panel (composant 3:1)',t['line'],t['panel'],th,3)
    c=C[th]
    for fgn in ('text','mid','dim','cyan','green','amber','red','gold'):
        for bgn in ('bg','panel','raised'):
            row(f'Cockpit {th} : {fgn} sur {bgn}',c[fgn],c[bgn],th,4.5)
    row(f'Cockpit {th} : bordure hairline sur panel (composant 3:1)',c['line'],c['panel'],th,3)
print('| Mesure | Avant-plan | Fond | Rapport | Seuil | Verdict |\n|---|---|---|---|---|---|')
for o in out: print('| %s | %s | %s | %s:1 | %s | %s |'%(o[0],o[1],o[2],o[3],o[4],o[5]))
```
