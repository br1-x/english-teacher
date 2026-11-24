// Words with a picture bundled under web/public/vocab-images (works offline and in the APK).
// Regenerate this list when web/scripts/download-vocab-images.mjs adds images.
const BUNDLED = new Set([
  'agriculture', 'apple', 'artist', 'astronomy', 'banana', 'bank', 'bee', 'biology', 'book',
  'bridge', 'business', 'butterfly', 'camera', 'car', 'ceremony', 'chair', 'chef', 'chemistry',
  'children', 'cinema', 'city', 'climate', 'cloud', 'coal', 'company', 'computer', 'culture',
  'daisy', 'dance', 'democracy', 'desert', 'diamond', 'doctor', 'dolphin', 'door', 'eagle',
  'earthquake', 'economics', 'education', 'election', 'electricity', 'elephant', 'energy',
  'engineer', 'environment', 'exercise', 'factory', 'family', 'farmer', 'festival', 'fire',
  'flower', 'football', 'forest', 'freedom', 'gas', 'geography', 'giraffe', 'gold', 'government',
  'grass', 'health', 'history', 'hotel', 'house', 'industry', 'investment', 'iron', 'jungle',
  'justice', 'lake', 'law', 'library', 'lion', 'market', 'marriage', 'mathematics', 'medicine',
  'money', 'moon', 'mountain', 'music', 'nuclear', 'nutrition', 'ocean', 'office', 'oil',
  'painting', 'park', 'parliament', 'peace', 'philosophy', 'phone', 'physics', 'pollution',
  'psychology', 'rain', 'recycling', 'religion', 'restaurant', 'river', 'road', 'rose', 'running',
  'school', 'science', 'scientist', 'sculpture', 'shark', 'ship', 'silver', 'snake', 'snow',
  'solar', 'soldier', 'sport', 'star', 'student', 'sun', 'surgery', 'swimming', 'table', 'teacher',
  'tennis', 'theater', 'thunder', 'tiger', 'trade', 'tradition', 'train', 'tree', 'tulip',
  'vaccine', 'volcano', 'war', 'water', 'wind', 'window', 'writer',
])

export function localImageFor(word: string): string | null {
  const key = word.trim().toLowerCase()
  return BUNDLED.has(key) ? `/vocab-images/${encodeURIComponent(key)}.jpg` : null
}

/** Every word that has a bundled picture (picture ↔ word game). */
export function bundledPictureWords(): string[] {
  return [...BUNDLED]
}
