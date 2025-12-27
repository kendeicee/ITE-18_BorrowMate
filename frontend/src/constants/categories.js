// Common categories for campus lending system
export const COMMON_CATEGORIES = [
  { id: 'electronics', name: 'Electronics' },
  { id: 'books', name: 'Books' },
  { id: 'sports', name: 'Sports Equipment' },
  { id: 'musical-instruments', name: 'Musical Instruments' },
  { id: 'lab-equipment', name: 'Lab Equipment' },
  { id: 'tools', name: 'Tools' },
  { id: 'clothing', name: 'Clothing & Accessories' },
  { id: 'furniture', name: 'Furniture' },
  { id: 'study-materials', name: 'Study Materials' },
  { id: 'art-supplies', name: 'Art Supplies' },
  { id: 'cooking', name: 'Cooking & Kitchen' },
  { id: 'other', name: 'Other' },
]

// Get category name by ID
export const getCategoryName = (categoryId) => {
  const category = COMMON_CATEGORIES.find(cat => cat.id === categoryId)
  return category ? category.name : 'Other'
}

// Get category ID by name
export const getCategoryId = (categoryName) => {
  const category = COMMON_CATEGORIES.find(cat => cat.name === categoryName)
  return category ? category.id : 'other'
}

