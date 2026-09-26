import importlib.util
from pathlib import Path
from datetime import datetime,date
import tempfile
import unittest
spec=importlib.util.spec_from_file_location('prepare',Path(__file__).parents[2]/'scripts/catalog/prepare.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class PrepareTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.folder=Path(self.tmp.name)
  self.row={'Produit':'TEST FORMAT 50ML','Qte':2,'Prix Vente':100,'Cout Achat':60,'Lot':'A01','Date Péremp.':datetime(2028,1,1),'Code Barre Lot':'00123','Bloqué':False,'Produit en rupture':False,'Psychotrope':'Non','Image':None,'Mt. Achat':120}
 def tearDown(self): self.tmp.cleanup()
 def run_rows(self,rows):
  return m.prepare([(r,{'file':'test.xlsx','sheet':'Sheet','row':i+2},('Test','test')) for i,r in enumerate(rows)],self.folder,date(2026,9,26),include_without_images=True)
 def test_identical_lots_sum_quantities_and_keep_sources(self):
  r=self.run_rows([self.row,{**self.row,'Qte':3,'Mt. Achat':180}]);lot=r['products'][0]['lots'][0]
  self.assertEqual(lot['quantity'],5);self.assertEqual(len(lot['sourceData']['rows']),2);self.assertEqual(lot['barcode'],'00123');self.assertFalse(lot['isEnabled'])
 def test_date_cost_price_number_barcode_and_format_keep_lots_distinct(self):
  for key,value in [('Date Péremp.',datetime(2029,1,1)),('Prix Vente',101),('Cout Achat',61),('Lot','A02'),('Code Barre Lot','00124')]:
   with self.subTest(key=key):self.assertEqual(self.run_rows([self.row,{**self.row,key:value}])['summary']['lots'],2)
  self.assertEqual(self.run_rows([self.row,{**self.row,'Produit':'TEST FORMAT 100ML'}])['summary']['products'],2)
 def test_empty_descriptions_are_not_invented(self):
  p=self.run_rows([self.row])['products'][0];self.assertEqual(p['description'],'');self.assertEqual(p['publicationStatus'],'draft');self.assertIn('no_image',p['reviewFlags'])
 def test_negative_fractional_and_invalid_rows_rejected(self):
  r=self.run_rows([{**self.row,'Qte':-1},{**self.row,'Qte':1.5},{**self.row,'Prix Vente':float('nan')},{**self.row,'Date Péremp.':'tomorrow'}]);self.assertEqual(r['summary']['rejectedRows'],4)
 def test_date_and_price_exceptions_retained_for_review(self):
  lots=self.run_rows([{**self.row,'Date Péremp.':datetime(2020,1,1),'Prix Vente':0},{**self.row,'Date Péremp.':None}])['products'][0]['lots']
  self.assertTrue(any('expired' in l['reviewFlags'] and 'zero_price' in l['reviewFlags'] for l in lots));self.assertTrue(any('expiry_missing' in l['reviewFlags'] for l in lots))
 def test_repeat_preparation_is_deterministic(self):
  self.assertEqual(self.run_rows([self.row,self.row]),self.run_rows([self.row,self.row]))
 def test_totals_reconcile_even_for_fully_identical_rows(self):
  r=self.run_rows([self.row]*4);self.assertEqual(r['summary']['totalQuantity'],8);self.assertEqual(r['summary']['acceptedRows'],4)

 def test_photo_only_selection_keeps_all_lots_of_a_photographed_product(self):
  (self.folder/'photo.jpg').write_bytes(b'photo fixture')
  rows=[{**self.row,'Image':'photo.jpg'}, {**self.row,'Lot':'B02'}, {**self.row,'Produit':'NO PHOTO'}]
  records=[(r,{'file':'test.xlsx','sheet':'Sheet','row':i+2},('Test','test')) for i,r in enumerate(rows)]
  result=m.prepare(records,self.folder,date(2026,9,26))
  self.assertEqual(result['summary']['products'],1);self.assertEqual(result['summary']['lots'],2)
  self.assertEqual(result['summary']['acceptedRows'],2);self.assertEqual(result['summary']['excludedRows'],1)
  self.assertEqual(result['summary']['excludedWithoutImages'],1)
  self.assertEqual(result['products'][0]['fingerprint'],self.run_rows(rows)['products'][next(i for i,p in enumerate(self.run_rows(rows)['products']) if p['name']==self.row['Produit'])]['fingerprint'])
 def test_missing_photo_file_is_excluded(self):
  result=m.prepare([({**self.row,'Image':'missing.jpg'},{'file':'test.xlsx','sheet':'Sheet','row':2},('Test','test'))],self.folder,date(2026,9,26))
  self.assertEqual(result['summary']['products'],0);self.assertEqual(result['summary']['excludedWithoutImages'],1)

if __name__=='__main__':unittest.main()
