from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor


ROOT = Path("/home/safouane/Downloads/workspace-0e6b15e1-04c1-405f-9f23-c4f69173e557")
OUT = ROOT / "output" / "invoices"
OUT.mkdir(parents=True, exist_ok=True)
DOCX_PATH = OUT / "facture-proforma-parafikra-pf-2026-001.docx"

NAVY = "073570"
INK = "172033"
MUTED = "5E6878"
PALE = "EFF5FB"
PALE_2 = "F7F9FC"
BORDER = "D9D9D9"
WHITE = "FFFFFF"
GOLD = "B9892B"


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=120, start=140, bottom=120, end=140):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for margin, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{margin}"))
        if node is None:
            node = OxmlElement(f"w:{margin}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_cell_border(cell, color=BORDER, size="8"):
    tc_pr = cell._tc.get_or_add_tcPr()
    borders = tc_pr.first_child_found_in("w:tcBorders")
    if borders is None:
        borders = OxmlElement("w:tcBorders")
        tc_pr.append(borders)
    for edge in ("top", "start", "bottom", "end", "insideH", "insideV"):
        tag = qn(f"w:{edge}")
        el = borders.find(tag)
        if el is None:
            el = OxmlElement(f"w:{edge}")
            borders.append(el)
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), size)
        el.set(qn("w:color"), color)


def set_cell_width(cell, width_cm):
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_w = tc_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        tc_pr.append(tc_w)
    tc_w.set(qn("w:w"), str(int(width_cm * 567)))
    tc_w.set(qn("w:type"), "dxa")


def set_table_column_widths(table, widths_cm):
    for index, width_cm in enumerate(widths_cm):
        table.columns[index].width = Cm(width_cm)
        for row in table.rows:
            row.cells[index].width = Cm(width_cm)
            set_cell_width(row.cells[index], width_cm)


def remove_paragraph_border(paragraph):
    p_pr = paragraph._p.get_or_add_pPr()
    p_bdr = p_pr.find(qn("w:pBdr"))
    if p_bdr is not None:
        p_pr.remove(p_bdr)


def add_run(paragraph, text, *, size=9.5, bold=False, color=INK, italic=False):
    run = paragraph.add_run(text)
    run.font.name = "Liberation Sans"
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = RGBColor.from_string(color)
    return run


def clear_cell(cell):
    cell.text = ""
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = 1.05
    return p


def label_value(cell, label, value, *, value_color=INK):
    p = cell.add_paragraph() if cell.paragraphs[0].text else cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(2.2)
    p.paragraph_format.line_spacing = 1.08
    add_run(p, label, size=8.4, bold=True, color=MUTED)
    add_run(p, value, size=8.8, color=value_color)


doc = Document()
section = doc.sections[0]
section.page_width = Cm(21)
section.page_height = Cm(29.7)
section.top_margin = Cm(1.25)
section.bottom_margin = Cm(1.15)
section.left_margin = Cm(1.35)
section.right_margin = Cm(1.35)
section.header_distance = Cm(0.5)
section.footer_distance = Cm(0.55)

styles = doc.styles
styles["Normal"].font.name = "Liberation Sans"
styles["Normal"].font.size = Pt(9.5)
styles["Normal"].font.color.rgb = RGBColor.from_string(INK)
styles["Normal"].paragraph_format.space_after = Pt(4)
styles["Title"].font.name = "Liberation Sans"
styles["Title"].font.size = Pt(21)
styles["Title"].font.bold = True
styles["Title"].font.color.rgb = RGBColor(0, 0, 0)
styles["Title"].paragraph_format.space_after = Pt(2)
title_p_pr = styles["Title"]._element.get_or_add_pPr()
title_p_bdr = title_p_pr.find(qn("w:pBdr"))
if title_p_bdr is not None:
    title_p_pr.remove(title_p_bdr)

# Header identity and invoice metadata
header = doc.add_table(rows=1, cols=2)
header.alignment = WD_TABLE_ALIGNMENT.CENTER
header.autofit = False
set_table_column_widths(header, [9.8, 8.5])
left, right = header.rows[0].cells
for c in (left, right):
    set_cell_border(c, "D9E2EC", "8")
    set_cell_margins(c, 160, 180, 150, 180)
    c.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER

set_cell_shading(left, NAVY)
p = clear_cell(left)
add_run(p, "KS", size=23, bold=True, color=WHITE)
p.paragraph_format.space_after = Pt(4)
p = left.add_paragraph()
p.paragraph_format.space_after = Pt(1)
add_run(p, "KHENTIT SAFOUANE AMINE", size=11.2, bold=True, color=WHITE)
p = left.add_paragraph()
p.paragraph_format.space_after = Pt(0)
add_run(p, "Prestataire numérique indépendant", size=8.8, color="DDE9F7")
add_run(p, "  •  safouane.site", size=8.8, bold=True, color=WHITE)

p = clear_cell(right)
p.style = doc.styles["Title"]
p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
remove_paragraph_border(p)
add_run(p, "FACTURE PRO FORMA", size=17.5, bold=True, color="000000")
p = right.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
p.paragraph_format.space_after = Pt(3)
add_run(p, "PREMIER ACOMPTE 50 %", size=9, bold=True, color=NAVY)
p = right.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
p.paragraph_format.space_after = Pt(1)
add_run(p, "N°  PF-2026-001", size=9.2, bold=True)
p = right.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
p.paragraph_format.space_after = Pt(0)
add_run(p, "Date  23/09/2026", size=9.2)

p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(8)
p.paragraph_format.space_after = Pt(8)
p.paragraph_format.line_spacing = 1.15
add_run(
    p,
    "Cette facture pro forma porte sur le premier acompte de 50 % relatif à la conception et au développement du site web ParaFikra. Le montant total convenu du projet est de 150 000,00 DA.",
    size=9.4,
)

# Parties
parties = doc.add_table(rows=2, cols=2)
parties.alignment = WD_TABLE_ALIGNMENT.CENTER
parties.autofit = False
set_table_column_widths(parties, [9.15, 9.15])
for row in parties.rows:
    for c in row.cells:
        set_cell_border(c)
        set_cell_margins(c, 110, 150, 110, 150)
        c.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER

for idx, title in enumerate(("PRESTATAIRE", "CLIENT / COMMANDITAIRE")):
    cell = parties.rows[0].cells[idx]
    set_cell_shading(cell, PALE)
    p = clear_cell(cell)
    add_run(p, title, size=8.5, bold=True, color=NAVY)

provider = parties.rows[1].cells[0]
client = parties.rows[1].cells[1]
clear_cell(provider)
clear_cell(client)
label_value(provider, "Nom et prénom  ", "Khentit Safouane Amine")
label_value(provider, "Statut  ", "Personne physique / particulier")
label_value(provider, "Adresse  ", "Cité 100 Logements, Salah Bouchaour, Skikda")
label_value(provider, "Téléphone  ", "0665 14 02 84")
label_value(provider, "E-mail  ", "khentitsafouaneamine@gmail.com")
label_value(provider, "Site web  ", "safouane.site")
label_value(provider, "RC / NIF / NIS  ", "Non communiqués")

label_value(client, "Nom ou raison sociale  ", "À compléter", value_color=GOLD)
label_value(client, "Projet  ", "ParaFikra")
label_value(client, "Site web  ", "parafikra.com.dz")
label_value(client, "Adresse  ", "À compléter", value_color=GOLD)
label_value(client, "Téléphone / e-mail  ", "À compléter", value_color=GOLD)
label_value(client, "RC / NIF / NIS  ", "À compléter si applicables", value_color=GOLD)

p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(8)
p.paragraph_format.space_after = Pt(4)
add_run(p, "DÉSIGNATION", size=9, bold=True, color=NAVY)

# Service line
items = doc.add_table(rows=2, cols=4)
items.alignment = WD_TABLE_ALIGNMENT.CENTER
items.autofit = False
widths = [11.15, 1.35, 2.9, 2.9]
set_table_column_widths(items, widths)
headers = ["Désignation", "Qté", "Prix unitaire", "Total"]
for r_idx, row in enumerate(items.rows):
    for i, c in enumerate(row.cells):
        set_cell_border(c)
        set_cell_margins(c, 130, 145, 130, 145)
        c.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        if r_idx == 0:
            set_cell_shading(c, NAVY)
            p = clear_cell(c)
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT if i == 0 else WD_ALIGN_PARAGRAPH.CENTER
            add_run(p, headers[i], size=8.5, bold=True, color=WHITE)
        else:
            set_cell_shading(c, WHITE if i == 0 else PALE_2)

p = clear_cell(items.rows[1].cells[0])
p.paragraph_format.line_spacing = 1.12
add_run(p, "Conception et développement du site web ParaFikra", size=9.2, bold=True)
p = items.rows[1].cells[0].add_paragraph()
p.paragraph_format.space_after = Pt(0)
p.paragraph_format.line_spacing = 1.12
add_run(p, "parafikra.com.dz - premier acompte de 50 % sur le montant total convenu de 150 000,00 DA.", size=8.6, color=MUTED)

for idx, value in enumerate(("1", "75 000,00 DA", "75 000,00 DA"), start=1):
    p = clear_cell(items.rows[1].cells[idx])
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER if idx == 1 else WD_ALIGN_PARAGRAPH.RIGHT
    add_run(p, value, size=8.8, bold=(idx == 3))

# Totals
totals = doc.add_table(rows=5, cols=2)
totals.alignment = WD_TABLE_ALIGNMENT.RIGHT
totals.autofit = False
set_table_column_widths(totals, [12.5, 5.8])
summary = [
    ("Montant total du projet", "150 000,00 DA"),
    ("Premier acompte - 50 %", "75 000,00 DA"),
    ("Solde restant", "75 000,00 DA"),
    ("TVA / taxes", "À compléter selon le régime applicable"),
    ("TOTAL À RÉGLER", "75 000,00 DA"),
]
for i, row in enumerate(totals.rows):
    for c in row.cells:
        set_cell_border(c)
        set_cell_margins(c, 90, 130, 90, 130)
        c.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        set_cell_shading(c, NAVY if i == 4 else PALE_2)
    p = clear_cell(row.cells[0])
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    add_run(p, summary[i][0], size=8.4, bold=(i == 4), color=WHITE if i == 4 else MUTED)
    p = clear_cell(row.cells[1])
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    add_run(p, summary[i][1], size=8.5 if i != 3 else 7.5, bold=(i in (0, 1, 4)), color=WHITE if i == 4 else INK)

p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(6)
p.paragraph_format.space_after = Pt(7)
p.paragraph_format.line_spacing = 1.12
add_run(p, "Arrêtée la présente facture pro forma à la somme de : ", size=8.8, bold=True)
add_run(p, "soixante-quinze mille dinars algériens.", size=8.8)

# Payment details
payment = doc.add_table(rows=1, cols=2)
payment.alignment = WD_TABLE_ALIGNMENT.CENTER
payment.autofit = False
set_table_column_widths(payment, [9.15, 9.15])
for i, c in enumerate(payment.rows[0].cells):
    set_cell_border(c)
    set_cell_margins(c, 130, 150, 130, 150)
    c.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
    set_cell_shading(c, PALE if i == 0 else WHITE)

p = clear_cell(payment.rows[0].cells[0])
add_run(p, "RÈGLEMENT", size=8.5, bold=True, color=NAVY)
label_value(payment.rows[0].cells[0], "Mode  ", "Virement ou versement au compte indiqué")
label_value(payment.rows[0].cells[0], "RIP  ", "00799999004139866407")
label_value(payment.rows[0].cells[0], "Bénéficiaire  ", "Khentit Safouane Amine")

p = clear_cell(payment.rows[0].cells[1])
add_run(p, "CONDITIONS", size=8.5, bold=True, color=NAVY)
label_value(payment.rows[0].cells[1], "Échéance  ", "À convenir", value_color=GOLD)
label_value(payment.rows[0].cells[1], "Objet  ", "Premier acompte de 50 %")
label_value(payment.rows[0].cells[1], "Référence projet  ", "ParaFikra - parafikra.com.dz")

p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(7)
p.paragraph_format.space_after = Pt(6)
p.paragraph_format.line_spacing = 1.08
add_run(p, "Document pro forma établi par une personne physique. Document commercial provisoire ne valant pas facture fiscale définitive.", size=7.8, italic=True, color=MUTED)

# Signatures
signatures = doc.add_table(rows=1, cols=2)
signatures.alignment = WD_TABLE_ALIGNMENT.CENTER
signatures.autofit = False
set_table_column_widths(signatures, [9.15, 9.15])
for i, c in enumerate(signatures.rows[0].cells):
    set_cell_border(c)
    set_cell_margins(c, 110, 150, 460, 150)
    c.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
    p = clear_cell(c)
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT if i == 0 else WD_ALIGN_PARAGRAPH.RIGHT
    add_run(p, "Signature du prestataire" if i == 0 else "Bon pour accord du client", size=8.2, bold=True, color=MUTED)

footer = section.footer
p = footer.paragraphs[0]
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(0)
add_run(p, "PF-2026-001  •  Khentit Safouane Amine  •  safouane.site  •  Page 1 sur 1", size=7.4, color=MUTED)

doc.core_properties.title = "Facture pro forma ParaFikra PF 2026 001"
doc.core_properties.subject = "Premier acompte de 50 pour cent pour le site parafikra.com.dz"
doc.core_properties.author = "Khentit Safouane Amine"
doc.core_properties.keywords = "facture pro forma, ParaFikra, développement web"

doc.save(DOCX_PATH)
print(DOCX_PATH)
