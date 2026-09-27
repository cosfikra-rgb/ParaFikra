from reportlab.pdfgen import canvas
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from pathlib import Path

BASE=Path('/home/safouane/Downloads/workspace-0e6b15e1-04c1-405f-9f23-c4f69173e557')
OUT=BASE/'output/pdf/Parafikra-catalogue-constats-et-options.pdf'
for name,file in [('Lato','Lato-Regular.ttf'),('LatoBold','Lato-Bold.ttf'),('LatoItalic','Lato-Italic.ttf')]:
 pdfmetrics.registerFont(TTFont(name,'/usr/share/fonts/truetype/lato/'+file))
pdfmetrics.registerFontFamily('Lato',normal='Lato',bold='LatoBold',italic='LatoItalic')
NAVY=colors.HexColor('#073570'); TEXT=colors.HexColor('#23384D'); MUTED=colors.HexColor('#62768B'); LIGHT=colors.HexColor('#EFF4FA'); LINE=colors.HexColor('#D7E1ED'); GREEN=colors.HexColor('#176B59')
styles={
 'kicker':ParagraphStyle('kicker',fontName='LatoBold',fontSize=9,leading=12,textColor=GREEN,spaceAfter=10),
 'title':ParagraphStyle('title',fontName='LatoBold',fontSize=25,leading=29,textColor=NAVY,spaceAfter=12),
 'lead':ParagraphStyle('lead',fontName='Lato',fontSize=11.4,leading=16,textColor=TEXT,spaceAfter=13),
 'h2':ParagraphStyle('h2',fontName='LatoBold',fontSize=13,leading=17,textColor=NAVY,spaceBefore=13,spaceAfter=7),
 'body':ParagraphStyle('body',fontName='Lato',fontSize=10.1,leading=14.5,textColor=TEXT,spaceAfter=7),
 'small':ParagraphStyle('small',fontName='Lato',fontSize=8.5,leading=11.5,textColor=MUTED,spaceAfter=5),
 'cell':ParagraphStyle('cell',fontName='Lato',fontSize=9.2,leading=12.5,textColor=TEXT),
 'head':ParagraphStyle('head',fontName='LatoBold',fontSize=9,leading=12,textColor=colors.white),
}
def p(s,style='body'):return Paragraph(s.replace(' ?', '\u00a0?'),styles[style])
def table(rows,widths,header=True):
 data=[[p(str(x),'head' if header and i==0 else 'cell') for x in row] for i,row in enumerate(rows)]
 t=Table(data,colWidths=widths,hAlign='LEFT')
 commands=[('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),10),('RIGHTPADDING',(0,0),(-1,-1),10),('TOPPADDING',(0,0),(-1,-1),8),('BOTTOMPADDING',(0,0),(-1,-1),8),('LINEBELOW',(0,0),(-1,-1),.5,LINE)]
 if header:commands.extend([('BACKGROUND',(0,0),(-1,0),NAVY),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,LIGHT])])
 t.setStyle(TableStyle(commands));return t
def box(text):
 t=Table([[p(text)]],colWidths=[499]);t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),LIGHT),('BOX',(0,0),(-1,-1),.6,LINE),('LEFTPADDING',(0,0),(-1,-1),13),('RIGHTPADDING',(0,0),(-1,-1),13),('TOPPADDING',(0,0),(-1,-1),11),('BOTTOMPADDING',(0,0),(-1,-1),6)]));return t

def footer(c,doc):
 w,h=A4;c.saveState();c.setFillColor(NAVY);c.setFont('LatoBold',12);c.drawString(48,h-35,'ParaFikra');c.setFont('Lato',8.5);c.setFillColor(MUTED);c.drawRightString(w-48,h-34,'CATALOGUE WEB  /  NOTE DE DÉCISION');c.setStrokeColor(LINE);c.line(48,43,w-48,43);c.setFont('Lato',8);c.drawString(48,29,'26 septembre 2026  •  Document de travail - aucune importation effectuée');c.drawRightString(w-48,29,str(doc.page));c.restoreState()

story=[]
story += [p('01  /  ÉTAT DES DONNÉES','kicker'),p('Préparer le catalogue<br/>avant sa mise en ligne','title'),p('Les fichiers transmis constituent une base de stock exploitable. Ils nécessitent toutefois une consolidation et une validation avant de devenir des fiches produits visibles et commandables.','lead')]
story += [box('<b>Décision proposée :</b> préparer les produits dans un espace de révision réservé à l’administration, puis publier progressivement une sélection validée. Cet espace reste à développer.')]
story += [p('Ce qui a été transmis','h2'),table([
 ['Fichier Excel','Lignes de stock','Lignes avec photo'],
 ['Autres','141','6'],['Compléments alimentaires','1 477','301'],['Dermocosmétiques 2','881','38'],['Dermocosmétiques','964','123'],['Espace bébé','1 724','286'],['Parapharmacie','2 871','345'],['<b>Total</b>','<b>8 058</b>','<b>1 099</b>']],[277,110,112]),Spacer(1,8),p('Une ligne représente un enregistrement de stock, souvent associé à un lot. Plusieurs lignes peuvent donc concerner le même article. Les deux fichiers « Dermocosmétiques » ne doivent pas automatiquement devenir deux catégories du site.','small')]
story += [p('Les quantités existent ; les fiches restent à compléter','h2'),p('<b>Disponibles :</b> nom, quantité, coût d’achat, prix de vente, code barre de lot et, selon les lignes, lot, péremption et lien vers une photo. Toutes les lignes ont une quantité entière positive. La fraîcheur de ce stock et sa disponibilité pour le web restent à confirmer.'),p('<b>À compléter ou valider :</b> descriptions destinées au client, photos manquantes, marque structurée, organisation des variantes et correspondance avec les catégories du site.')]
story += [p('<b>Couverture photo : environ 11 %.</b> Les 673 images fournies correspondent à 673 noms distincts, sur 6 077 noms après normalisation des espaces et de la casse. Les 5 404 autres noms n’ont pas de photo liée. Tous les fichiers image référencés existent et sont lisibles ; leur adéquation visuelle produit par produit reste à valider.','body'),p('Les 6 077 noms sont un indicateur de volume, pas un nombre définitif de produits : les rapprochements et regroupements restent à confirmer.','small')]

story += [PageBreak(),p('02  /  POINTS À RÉSOUDRE','kicker'),p('Ce qui bloque une<br/>publication automatique','title')]
for title,text in [
 ('1. Consolider les lots sans doubler le stock','1 372 noms apparaissent plusieurs fois et 13 lignes supplémentaires sont strictement identiques. Il faut distinguer les lots à cumuler des doublons à écarter. Le code barre de lot se répète également : il ne suffit pas comme identifiant unique de ligne.'),
 ('2. Choisir un prix de vente unique','568 noms répétés présentent des prix de vente différents ; 86 disposent d’une photo. PPA et Prix Vente diffèrent sur 325 lignes et 5 lignes ont un prix de vente nul. Le tarif web à appliquer doit être confirmé avant publication.'),
 ('3. Définir les unités et les variantes','La taille, le volume ou le conditionnement figurent souvent dans le nom. Certaines références indiquent seulement « tailles variées », sans stock par taille. L’application gère un prix par produit, sans prix propre à chaque variante ni stock par combinaison taille/couleur. Garder les formats séparés est possible pour un premier lancement.'),
 ('4. Vérifier les exceptions de la source','Une date de péremption est antérieure au 26 septembre 2026 ; 1 534 dates sont absentes et 1 069 sont en 2040 ou au-delà. Une ligne est signalée en rupture malgré un stock positif. Une autre porte le marqueur « Psychotrope : Oui ». Ces données doivent être clarifiées ; elles ne constituent pas à elles seules une classification validée.')]:
 story += [p(title,'h2'),p(text)]
story += [p('Contraintes de la plateforme actuelle','h2'),box('<b>Créer un produit le rend public.</b> Il n’existe pas de statut brouillon ou archivé. Mettre le stock à zéro empêche l’achat, mais ne masque pas la fiche. Une publication contrôlée nécessite donc une évolution de l’application.')]
story += [Spacer(1,9),p('<b>Avant l’import :</b> séparer les données internes des données publiques, car le coût d’achat figure actuellement dans la réponse publique des produits ; prévoir un import relançable sans doublons avec des identifiants stables ; remplacer l’image de secours générique pour les fiches sans photo.'),p('<b>Historique à préserver :</b> le catalogue actuel comporte 15 produits. Dans la base configurée inspectée, 12 sont liés à des lignes de commande. Leur retrait doit être organisé sans suppression involontaire de l’historique. L’application ne gère pas non plus le stock par lot ou par date de péremption.')]

story += [Spacer(1,10),p('<b>Sources et limites.</b> Audit des six Excel listés en page 1, du dossier parafikraphotosnew, du code, de l’API publique et des liens produits-commandes dans la base configurée. Lecture seule : aucun produit ni fichier source modifié. Les données commerciales et les stocks restent à valider par l’équipe métier.','small')]

story += [PageBreak(),p('03  /  CHOIX DE MISE EN ŒUVRE','kicker'),p('Choisir le parcours<br/>et les responsabilités','title')]
story += [table([
 ['Approche','Fonctionnement et conséquence'],
 ['<b>A. Compléter les Excel</b>','L’équipe fournit un catalogue final validé avant l’import. Moins de développement d’interface, mais un travail de préparation important dans les fichiers.'],
 ['<b>B. Révision dans l’admin</b><br/>Approche recommandée','Les données sont préparées dans une file privée. L’équipe complète et valide les fiches avant publication. Nécessite un espace de révision et un contrôle de visibilité.'],
 ['<b>C. Lancer une sélection</b>','Une gamme prioritaire est validée et publiée par lots. Le reste attend. Cette stratégie peut être combinée avec A ou B.']],[153,346]),Spacer(1,12),box('<b>Recommandation : B + C.</b> Commencer par une sélection prioritaire, en utilisant les produits avec photos comme candidats à réviser. Une photo présente ne suffit pas à autoriser la publication. Les autres produits restent en attente.')]
story += [p('Décisions attendues de l’équipe ParaFikra','h2')]
questions=[
 ('Périmètre','Tout le catalogue à terme, ou une sélection ? Quelles catégories lancer en premier ?'),
 ('Stock','À quelle date correspond Qte ? Est-ce le stock partagé avec le magasin ? Quelle part réserver au web, et qui assure sa mise à jour ?'),
 ('Doublons et prix','Quels lots cumuler ? Quel prix retenir en cas de conflit ? La quantité désigne-t-elle une pièce, une boîte ou un paquet ?'),
 ('Variantes','Conserver les tailles et formats séparés au départ, ou les regrouper ? Qui confirme les options et leurs quantités ?'),
 ('Contenu','Photo et description obligatoires avant publication ? Qui fournit et valide les éléments manquants ?'),
 ('Validation et historique','Qui peut publier, et par quels lots ? Quels produits existants retirer tout en conservant les commandes associées ?'),
]
for i,(label,text) in enumerate(questions,1):story.append(p(f'<b>{i}. {label}.</b> {text}'))
story += [p('Séquence proposée après accord','h2'),p('Valider les règles et les responsables → préparer un échantillon représentatif → faire approuver cet échantillon → importer en révision → publier les lots approuvés et organiser les mises à jour de stock.'),p('Un chiffrage et un calendrier pourront être établis une fois le périmètre de lancement, le niveau de regroupement et le mode de validation retenus.','small')]


doc=SimpleDocTemplate(str(OUT),pagesize=A4,rightMargin=48,leftMargin=48,topMargin=64,bottomMargin=58,title='ParaFikra - Catalogue : constats et options de mise en ligne',author='ParaFikra',subject='Audit des données et décisions avant import du catalogue')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
print(OUT)
