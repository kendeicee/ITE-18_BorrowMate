/**
 * Check if user account is complete
 * Account is complete if it has id_number and department
 */
export const isAccountComplete = (user) => {
  return !!(user?.id_number && user?.department)
}

/**
 * Get account completion message
 */
export const getAccountCompletionMessage = (user) => {
  if (isAccountComplete(user)) return null
  
  const missing = []
  if (!user?.id_number) missing.push('ID Number')
  if (!user?.department) missing.push('Department')
  
  return `Please complete your account by providing: ${missing.join(' and ')}`
}

