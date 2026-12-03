/** Purposes a learning grant can permit. Shared with AI-Powered Risk Intelligence (docs/guardian-ai.md). */
export const GRANT_CATEGORIES = ['ONLINE_COURSE', 'CERTIFICATION', 'EXAM_FEE', 'BOOKS', 'LEARNING_RESOURCES'];

export const MERCHANT_CATEGORIES = [...GRANT_CATEGORIES, 'ELECTRONICS', 'FOOD_DINING', 'GAMING_BETTING', 'APPAREL', 'TRAVEL', 'OTHER'];

export const CATEGORY_LABELS = {
  ONLINE_COURSE: 'Online courses',
  CERTIFICATION: 'Certification fees',
  EXAM_FEE: 'Examination fees',
  BOOKS: 'Books and study material',
  LEARNING_RESOURCES: 'Learning resources',
  ELECTRONICS: 'Electronics',
  FOOD_DINING: 'Food and dining',
  GAMING_BETTING: 'Gaming and betting',
  APPAREL: 'Apparel',
  TRAVEL: 'Travel',
  OTHER: 'Other',
};

/** Merchant category codes treated as educational. */
export const EDUCATION_MCCS = new Set(['8211', '8220', '8241', '8244', '8249', '8299', '5942', '5943', '5192']);

export const isGrantCategory = (value) => GRANT_CATEGORIES.includes(value);
