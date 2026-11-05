#!/usr/bin/env python3
"""Read-only XLSX preparation. Never connects to a database or uploads images."""
import argparse
from collections import Counter
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
import hashlib
import json
from pathlib import Path
import re
import unicodedata

CATEGORY_MAP = {
    'autres': ('Autres', 'autres'),
    'compléments alimentaires': ('Compléments alimentaires', 'complements-alimentaires'),
    'dermocosmétiques': ('Dermocosmétique', 'dermocosmetique'),
    'dermocosmétiques 2': ('Dermocosmétique', 'dermocosmetique'),
    'espace bebe': ('Bébé & Maman', 'bebe-maman'),
    'parapharmacie': ('Parapharmacie', 'parapharmacie'),
}
REQUIRED = {'Produit', 'Qte', 'Prix Vente', 'Cout Achat', 'Lot', 'Date Péremp.', 'Code Barre Lot'}
# Quantities/extended totals do not distinguish lots. A missing photo does not either.
NON_IDENTITY = {'Produit', 'Qte', 'Mt. Achat', 'Mt. Vente', 'Mt. TVA', 'Image', 'Selection', 'Vérifié'}

def clean(value):
    return ' '.join(unicodedata.normalize('NFC', str('' if value is None else value)).replace('_x000D_', ' ').split())

def canonical(value):
    if isinstance(value, (datetime, date)): return value.isoformat()[:10]
    if isinstance(value, bool): return value
    if isinstance(value, (int, float, Decimal)): return str(Decimal(str(value)).normalize())
    return clean(value) or None

def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()

def number(value, field, integer=False):
    try: n = Decimal(str(value))
    except (InvalidOperation, ValueError): raise ValueError(f'{field}: nombre manquant ou invalide')
    if not n.is_finite() or n < 0 or (integer and n != int(n)):
        raise ValueError(f'{field}: valeur négative, non finie ou quantité non entière')
    if integer and n > 2147483647: raise ValueError(f'{field}: quantité trop grande')
    return int(n) if integer else float(n)

def prepare(records, image_dir, as_of, include_without_images=False):
    products, rejected = {}, []
    images = {p.name.casefold(): p for p in image_dir.iterdir() if p.is_file()}
    for raw, source, category in records:
        try:
            name = clean(raw.get('Produit'))
            if not name: raise ValueError('Produit: nom manquant')
            qty = number(raw.get('Qte'), 'Qte', True)
            price = number(raw.get('Prix Vente'), 'Prix Vente')
            cost = number(raw.get('Cout Achat'), 'Cout Achat')
            exp = raw.get('Date Péremp.')
            if exp is not None and not isinstance(exp, (date, datetime)):
                raise ValueError('Date Péremp.: date Excel requise')
            exp = exp.isoformat()[:10] if exp else None
        except ValueError as e:
            rejected.append({'source': source, 'reason': str(e), 'raw': {k: canonical(v) for k,v in raw.items()}})
            continue
        key = 'pfp_' + digest(name.casefold())[:24]
        product = products.setdefault(key, {'importKey': key, 'name': name, 'description': '', 'categories': {}, 'images': {}, 'lots': {}, 'reviewFlags': []})
        product['categories'][category[1]] = {'name': category[0], 'slug': category[1]}
        flags = []
        if exp is None: flags.append('expiry_missing')
        elif exp < as_of.isoformat(): flags.append('expired')
        elif int(exp[:4]) >= 2040: flags.append('expiry_placeholder')
        if not clean(raw.get('Lot')) or clean(raw.get('Lot')) in {'-', '00000', '19000101'}: flags.append('lot_number_missing_or_placeholder')
        if not price: flags.append('zero_price')
        if raw.get('Bloqué') is True: flags.append('blocked_in_source')
        if raw.get('Produit en rupture') is True: flags.append('source_stock_conflict')
        if clean(raw.get('Psychotrope')).casefold() == 'oui': flags.append('source_restriction_to_verify')
        identity = {k: canonical(v) for k,v in raw.items() if k not in NON_IDENTITY}
        lot_key = 'pfl_' + digest({'product': key, 'fields': identity})[:24]
        lot = product['lots'].setdefault(lot_key, {
            'importKey': lot_key, 'label': f"Lot {clean(raw.get('Lot')) or 'sans numéro'} · {lot_key[-6:].upper()}",
            'lotNumber': clean(raw.get('Lot')) or None, 'barcode': clean(raw.get('Code Barre Lot')) or None,
            'expiresAt': exp, 'price': price, 'costPrice': cost, 'quantity': 0,
            'isEnabled': False, 'reviewFlags': flags, 'sourceData': {'identity': identity, 'rows': []},
        })
        lot['quantity'] += qty
        if lot['quantity'] > 2147483647: raise ValueError('Quantité cumulée trop grande')
        lot['sourceData']['rows'].append({'source': source, 'quantity': qty, 'raw': {k: canonical(v) for k,v in raw.items()}})
        ref = clean(raw.get('Image'))
        if ref:
            filename = re.split(r'[\\/]', ref)[-1]
            photo = images.get(filename.casefold())
            if not photo:
                product['reviewFlags'].append('image_file_missing')
            elif photo.stat().st_size > 8 * 1024 * 1024:
                product['reviewFlags'].append('image_too_large')
            else:
                product['images'][filename.casefold()] = {'filename': photo.name, 'sha256': hashlib.sha256(photo.read_bytes()).hexdigest()}
    result, excluded = [], []
    for product in sorted(products.values(), key=lambda x: x['importKey']):
        product['categories'] = sorted(product['categories'].values(), key=lambda x: x['slug'])
        if len(product['categories']) > 1: product['reviewFlags'].append('category_conflict')
        product['images'] = sorted(product['images'].values(), key=lambda x:x['filename'])
        if not product['images'] and not include_without_images:
            excluded.append({'importKey': product['importKey'], 'name': product['name'], 'reason': 'no_usable_image',
                'sourceRows': sum(len(l['sourceData']['rows']) for l in product['lots'].values())})
            continue
        if not product['images']: product['reviewFlags'].append('no_image')
        product['lots'] = sorted(product['lots'].values(), key=lambda x:x['importKey'])
        for lot in product['lots']:
            lot['sourceData']['rows'].sort(key=lambda x:(x['source']['file'], x['source']['sheet'], x['source']['row']))
            if len(lot['sourceData']['rows']) > 1:
                lot['reviewFlags'].append('merged_rows_confirm_stock')
            lot['fingerprint'] = digest({k:v for k,v in lot.items() if k != 'fingerprint'})
        product['reviewFlags'] = sorted(set(product['reviewFlags']))
        product['publicationStatus'] = 'draft'
        product['fingerprint'] = digest(product)
        result.append(product)
    lots = [lot for p in result for lot in p['lots']]
    return {'schemaVersion': 1, 'asOf': as_of.isoformat(), 'policy': 'strict-lot-fields-sum-quantity-v1', 'imagePolicy': 'all-for-audit' if include_without_images else 'required',
        'summary': {'sourceRows': len(records), 'acceptedRows': sum(len(l['sourceData']['rows']) for l in lots),
        'rejectedRows': len(rejected), 'excludedWithoutImages': len(excluded), 'excludedRows': sum(p['sourceRows'] for p in excluded), 'products': len(result), 'lots': len(lots),
        'mergedLots': sum(len(l['sourceData']['rows'])>1 for l in lots),
        'totalQuantity': sum(l['quantity'] for l in lots),
        'productsWithImages': sum(bool(p['images']) for p in result),
        'lotFlags': dict(Counter(f for l in lots for f in l['reviewFlags']))}, 'products': result, 'rejected': rejected, 'excluded': excluded}

def read_workbooks(folder):
    import openpyxl
    records, sources = [], []
    for path in sorted(folder.glob('*.xlsx')):
        if path.name.startswith('~$'): continue
        category = CATEGORY_MAP.get(path.stem.casefold())
        if not category: raise ValueError(f'Catégorie inconnue : {path.name}. Compléter CATEGORY_MAP.')
        sources.append({'file': path.name, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
        book = openpyxl.load_workbook(path, read_only=True, data_only=False)
        for sheet in book:
            rows = iter(sheet.iter_rows()); header = next(rows, ())
            names = [clean(c.value) for c in header]
            if not REQUIRED.issubset(names) or len(names)!=len(set(names)):
                raise ValueError(f'En-têtes manquants ou dupliqués : {path.name}/{sheet.title}')
            for row_number, cells in enumerate(rows, 2):
                if not any(c.value is not None for c in cells): continue
                row_dict = dict(zip(names, [c.value for c in cells]))
                if not clean(row_dict.get('Produit')): continue
                if any(c.data_type in {'f','e'} for c in cells):
                    raise ValueError(f'Formule/erreur Excel non prise en charge : {path.name}/{sheet.title}/{row_number}')
                records.append((row_dict, {'file':path.name,'sheet':sheet.title,'row':row_number},category))
        book.close()
    if not records: raise ValueError('Aucune ligne à préparer')
    return records,sources

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,required=True,help='Folder containing excel files/ and parafikraphotosnew/')
    parser.add_argument('--output',type=Path,required=True,help='Private JSON output; never put under public/')
    parser.add_argument('--as-of',type=date.fromisoformat,required=True)
    args=parser.parse_args()
    if 'public' in args.output.resolve().parts: parser.error('Le rapport contient des coûts privés ; ne pas écrire dans public/.')
    records,sources=read_workbooks(args.source/'excel files')
    report=prepare(records,args.source/'parafikraphotosnew',args.as_of)
    report['sources']=sources
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    args.output.chmod(0o600)
    print(json.dumps(report['summary'],ensure_ascii=False,indent=2))
    print(f'Rapport privé : {args.output}. Aucune écriture en base, aucun upload.')
    if report['rejected']: raise SystemExit(2)

if __name__=='__main__': main()
