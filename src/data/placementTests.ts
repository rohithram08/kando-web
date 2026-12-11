// Server-graded JLPT placement tests (Checkpoint B1).
// All questions, options, and answer keys are stored strictly on the server in `placement_questions`.
// Never embed answer keys in the client bundle.

export interface PlacementQuestion {
  id: string;
  category: 'kanji' | 'vocabulary' | 'grammar' | 'reading';
  question: string;
  questionRomaji: string;
  options: string[];
}

export interface LevelPlacementTest {
  level: 'N4' | 'N3' | 'N2' | 'N1';
  title: string;
  description: string;
  passingScore: number;
  questions: PlacementQuestion[];
}

export const PLACEMENT_TESTS: Record<string, LevelPlacementTest> = {};
