import importlib.util
import io
import tempfile
import unittest
from pathlib import Path

import openpyxl
from docx import Document
from docx.oxml.ns import qn
from PIL import Image


CONVERTER = Path(__file__).resolve().parents[1] / '題庫轉換' / 'word_to_bank.py'
SPEC = importlib.util.spec_from_file_location('word_to_bank', CONVERTER)
converter = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(converter)
COLORS = ('#f72020', '#10aa10', '#2222ed', '#ff9911')


def add_picture(paragraph, color):
    buffer = io.BytesIO()
    Image.new('RGB', (80, 60), color).save(buffer, 'PNG')
    buffer.seek(0)
    return paragraph.add_run().add_picture(buffer)


class WordBankPicturesTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.path = Path(self.directory.name) / '原卷.docx'
        self.doc = Document()

    def convert(self):
        self.doc.add_paragraph('《答案》Ｂ')
        self.doc.save(self.path)
        result = converter.convert_file(str(self.path))
        self.assertTrue(result['ok'])
        workbook = openpyxl.load_workbook(result['xlsx'])
        self.addCleanup(workbook.close)
        return workbook['題目'], result['text']

    def test_four_option_images_keep_position_and_annotations(self):
        paragraph = self.doc.add_paragraph('1.（　）哪一張圖符合題意？')
        for letter, color in zip('ＡＢＣＤ', COLORS):
            paragraph.add_run(f'\n（{letter}）\n')
            add_picture(paragraph, color)
        paragraph.add_run('\n【注釋】詞義說明。【100基本學測一】')
        worksheet, report = self.convert()
        self.assertEqual(worksheet['B2'].value, '哪一張圖符合題意？\n【注釋】詞義說明。')
        self.assertEqual([worksheet.cell(2,i).value for i in range(3,7)], ['（Ａ）','（Ｂ）','（Ｃ）','（Ｄ）'])
        self.assertEqual(worksheet['G2'].value, 'B')
        self.assertIsNone(worksheet['M2'].value)
        self.assertIn('（Ａ）～（Ｄ）', worksheet['H2'].value)
        self.assertIn('第 1 題合併 4 張圖片', report)
        self.assertEqual(len(worksheet._images), 1)
        image = Image.open(io.BytesIO(worksheet._images[0]._data()))
        for (x,y), color in zip(((.25,.25),(.75,.25),(.25,.75),(.75,.75)),COLORS):
            self.assertEqual(image.getpixel((int(image.width*x),int(image.height*y))), tuple(bytes.fromhex(color[1:])))

    def test_mixed_options_keep_text_and_tie_image_to_its_slot(self):
        self.doc.add_paragraph('1.（　）依兩張附圖判斷。')
        add_picture(self.doc.add_paragraph(), COLORS[0])
        add_picture(self.doc.add_paragraph(), COLORS[1])
        self.doc.add_paragraph('（Ａ）純文字甲')
        paragraph = self.doc.add_paragraph('（Ｂ）')
        add_picture(paragraph, COLORS[2])
        self.doc.add_paragraph('（Ｃ）純文字丙（Ｄ）純文字丁')
        worksheet, report = self.convert()
        self.assertEqual([worksheet.cell(2,i).value for i in range(3,7)], ['純文字甲','（Ｂ）','純文字丙','純文字丁'])
        self.assertIsNone(worksheet['M2'].value)
        self.assertEqual(len(worksheet._images), 1)
        self.assertIn('第 1 題合併 3 張圖片', report)

    def test_unreadable_image_needs_review_even_with_four_text_options(self):
        paragraph = self.doc.add_paragraph('1.（　）讀圖作答。')
        image = add_picture(paragraph, COLORS[0])
        image._inline.find('.//' + qn('a:blip')).set(qn('r:embed'), 'rId不存在')
        self.doc.add_paragraph('（Ａ）甲（Ｂ）乙（Ｃ）丙（Ｄ）丁')
        worksheet, report = self.convert()
        self.assertEqual(worksheet['M2'].value, '待審')
        self.assertIn('1 張圖片讀不到', report)

    def test_unknown_option_mapping_keeps_image_for_review(self):
        paragraph = self.doc.add_paragraph('1.（　）哪一張圖正確？')
        add_picture(paragraph, COLORS[0])
        worksheet, report = self.convert()
        self.assertEqual(worksheet['M2'].value, '待審')
        self.assertIn('不足以確認全部 A～D 選項', report)
        self.assertEqual(len(worksheet._images), 1)

    def test_image_after_citation_still_belongs_to_stem(self):
        paragraph = self.doc.add_paragraph('1.（　）依附圖選答案。\n（Ａ）甲（Ｂ）乙（Ｃ）丙（Ｄ）丁。【91基本學測一】\n')
        add_picture(paragraph, COLORS[0])
        worksheet, report = self.convert()
        self.assertIsNone(worksheet['M2'].value)
        self.assertNotIn('已標記圖像選項', report)
        payload = worksheet._images[0]._data()
        self.assertEqual(Image.open(io.BytesIO(payload)).size, (80,60))

    def test_missing_option_image_does_not_invent_a_choice(self):
        paragraph = self.doc.add_paragraph('1.（　）比較四張圖。')
        for letter, color in zip('ＡＢＣＤ', COLORS):
            paragraph.add_run(f'\n（{letter}）\n')
            if letter != 'Ｃ':
                add_picture(paragraph, color)
        worksheet, _ = self.convert()
        self.assertIsNone(worksheet['E2'].value)
        self.assertEqual(worksheet['M2'].value, '待審')
        self.assertEqual(len(worksheet._images), 1)

    def test_floating_option_image_needs_review(self):
        paragraph = self.doc.add_paragraph('1.（　）比較四張圖。')
        for i, (letter, color) in enumerate(zip('ＡＢＣＤ', COLORS)):
            paragraph.add_run(f'\n（{letter}）\n')
            picture = add_picture(paragraph, color)
            if i == 2:
                picture._inline.tag = qn('wp:anchor')
        worksheet, report = self.convert()
        self.assertEqual(worksheet['M2'].value, '待審')
        self.assertIn('浮動圖片和選項的對應無法確認', report)
        self.assertNotIn('已標記圖像選項', report)
        self.assertEqual(len(worksheet._images), 1)


if __name__ == '__main__':
    unittest.main()
