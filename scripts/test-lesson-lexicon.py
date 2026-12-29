"""Regression checks for the scoped rules used by check-lesson-lexicon.py."""
import runpy
from pathlib import Path
import unittest

audit = runpy.run_path(str(Path(__file__).with_name('check-lesson-lexicon.py')))

def unresolved(key, jp):
    n=int(key[1])
    return [token[2] for token in audit['issues'](jp,n)
            if not audit['evidence'](key,n,jp,token)]

class LessonScope(unittest.TestCase):
    def test_exact_word_and_counter(self):
        self.assertEqual(unresolved('n5k105','お茶を飲みます。'),[])
        self.assertEqual(unresolved('n5k011','百円です。'),[])
        self.assertIn('円',unresolved('n5k011','円です。'))

    def test_later_lemma_outside_target(self):
        self.assertEqual(unresolved('n5_g055','本を買うために店に行きます。'),[])
        self.assertIn('ため',unresolved('n5k044','学力を上げるために、本を読みます。'))
        self.assertIn('生存',unresolved('n3k184','水がなければ、生物は生存できない。'))

    def test_character_is_not_word_permission(self):
        self.assertEqual(unresolved('n5k044','「力」を大きく書きます。'),[])
        self.assertIn('力',unresolved('n5k044','あの人は力がつよいです。'))
        self.assertIn('力',unresolved('n5k044','「力」を書いて力をつけます。'))
        self.assertIn('力',unresolved('n5k032','「力」を大きく書きます。'))

    def test_missing_levels_do_not_promote_harder_words(self):
        self.assertIn('あす',unresolved('n5_g038','あすは雨がふるでしょう。'))
        self.assertEqual(unresolved('n5_g038','あしたは雨でしょう。'),[])

if __name__ == '__main__':
    unittest.main()
