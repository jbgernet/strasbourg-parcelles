css=open('pipeline/css.txt').read(); body=open('pipeline/body.html').read(); js=open('pipeline/app.js').read()
data=open('work/out/quartiers.json').read()
js=js.replace('/*DATA*/null',data,1)
head='''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Strasbourg parcelle par parcelle</title>
<meta name="claude:search" content="Carte interactive des parcelles cadastrales de Strasbourg avec bruit, risques, sols pollués, urbanisme, bâti, DPE et proximités, et une vue des quartiers IRIS. On cherche une adresse, on ouvre la fiche d’une parcelle, on compare des parcelles ou on dessine une zone. Outil d’aide à l’achat immobilier, façon atlas cartographique.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=Public+Sans:wght@400;500;600&display=swap" rel="stylesheet">
'''
open('index.html','w').write(head+css+'\n</head>\n'+body+'\n<script>\n'+js+'\n</script>\n</body>\n</html>\n')
open('work/out/app_check.js','w').write(js)
