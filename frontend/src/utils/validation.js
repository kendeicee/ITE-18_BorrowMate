/**
 * Validation utility functions for authentication forms
 */

/**
 * Validate CarSU email address
 * @param {string} email - Email to validate
 * @returns {object} - { isValid: boolean, error: string }
 */
export const validateCarSUEmail = (email) => {
  if (!email || email.trim() === '') {
    return { isValid: false, error: 'Email is required' }
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    return { isValid: false, error: 'Please enter a valid email address' }
  }

  const carsuDomain = '@carsu.edu.ph'
  if (!email.toLowerCase().endsWith(carsuDomain)) {
    return { isValid: false, error: 'Only CarSU email addresses (@carsu.edu.ph) are allowed' }
  }

  return { isValid: true, error: null }
}

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @returns {object} - { isValid: boolean, error: string }
 */
export const validatePassword = (password) => {
  if (!password || password.trim() === '') {
    return { isValid: false, error: 'Password is required' }
  }

  if (password.length < 8) {
    return { isValid: false, error: 'Password must be at least 8 characters long' }
  }

  // Optional: Add more password strength requirements
  // if (!/[A-Z]/.test(password)) {
  //   return { isValid: false, error: 'Password must contain at least one uppercase letter' }
  // }
  // if (!/[a-z]/.test(password)) {
  //   return { isValid: false, error: 'Password must contain at least one lowercase letter' }
  // }
  // if (!/[0-9]/.test(password)) {
  //   return { isValid: false, error: 'Password must contain at least one number' }
  // }

  return { isValid: true, error: null }
}

/**
 * Validate ID number format (000-00000)
 * @param {string} idNumber - ID number to validate
 * @returns {object} - { isValid: boolean, error: string }
 */
export const validateIDNumber = (idNumber) => {
  if (!idNumber || idNumber.trim() === '') {
    return { isValid: false, error: 'ID Number is required' }
  }

  const idNumberPattern = /^\d{3}-\d{5}$/
  if (!idNumberPattern.test(idNumber)) {
    return { isValid: false, error: 'ID Number must be in the format: 000-00000 (e.g., 202-12345)' }
  }

  return { isValid: true, error: null }
}

/**
 * Validate full name
 * @param {string} fullName - Full name to validate
 * @returns {object} - { isValid: boolean, error: string }
 */
export const validateFullName = (fullName) => {
  if (!fullName || fullName.trim() === '') {
    return { isValid: false, error: 'Full name is required' }
  }

  if (fullName.trim().length < 2) {
    return { isValid: false, error: 'Full name must be at least 2 characters long' }
  }

  if (fullName.trim().length > 100) {
    return { isValid: false, error: 'Full name must not exceed 100 characters' }
  }

  // Allow letters, spaces, hyphens, and apostrophes
  const namePattern = /^[a-zA-Z\s'-]+$/
  if (!namePattern.test(fullName.trim())) {
    return { isValid: false, error: 'Full name can only contain letters, spaces, hyphens, and apostrophes' }
  }

  return { isValid: true, error: null }
}

/**
 * Validate contact number (Philippine format)
 * @param {string} contactNumber - Contact number to validate
 * @returns {object} - { isValid: boolean, error: string }
 */
export const validateContactNumber = (contactNumber) => {
  // Contact number is optional, so empty is valid
  if (!contactNumber || contactNumber.trim() === '') {
    return { isValid: true, error: null }
  }

  // Remove spaces, dashes, and parentheses for validation
  const cleaned = contactNumber.replace(/[\s\-()]/g, '')

  // Philippine mobile number format: 09XXXXXXXXX (11 digits starting with 09)
  // or +639XXXXXXXXX (13 characters starting with +63)
  const phMobilePattern = /^(09|\+639)\d{9}$/
  if (!phMobilePattern.test(cleaned)) {
    return { isValid: false, error: 'Please enter a valid Philippine mobile number (09XXXXXXXXX or +639XXXXXXXXX)' }
  }

  if (cleaned.length > 15) {
    return { isValid: false, error: 'Contact number must not exceed 15 characters' }
  }

  return { isValid: true, error: null }
}

/**
 * Validate department selection
 * @param {string} department - Department to validate
 * @returns {object} - { isValid: boolean, error: string }
 */
export const validateDepartment = (department) => {
  if (!department || department.trim() === '') {
    return { isValid: false, error: 'Department is required' }
  }

  return { isValid: true, error: null }
}

/**
 * Validate role type
 * @param {string} roleType - Role type to validate
 * @returns {object} - { isValid: boolean, error: string }
 */
export const validateRoleType = (roleType) => {
  const validRoles = ['Borrower', 'Owner', 'Both']
  if (!roleType || !validRoles.includes(roleType)) {
    return { isValid: false, error: 'Please select a valid role type' }
  }

  return { isValid: true, error: null }
}

/**
 * Validate login credentials
 * @param {object} credentials - { email, password, role }
 * @returns {object} - { isValid: boolean, errors: object }
 */
export const validateLoginCredentials = (credentials) => {
  const errors = {}

  // Validate email
  const emailValidation = validateCarSUEmail(credentials.email)
  if (!emailValidation.isValid) {
    errors.email = emailValidation.error
  }

  // Validate password
  const passwordValidation = validatePassword(credentials.password)
  if (!passwordValidation.isValid) {
    errors.password = passwordValidation.error
  }

  // Validate role
  if (!credentials.role || !['borrower', 'owner'].includes(credentials.role)) {
    errors.role = 'Please select a valid role'
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  }
}

/**
 * Validate registration data
 * @param {object} formData - Registration form data
 * @returns {object} - { isValid: boolean, errors: object }
 */
export const validateRegistrationData = (formData) => {
  const errors = {}

  // Validate ID number
  const idValidation = validateIDNumber(formData.id_number)
  if (!idValidation.isValid) {
    errors.id_number = idValidation.error
  }

  // Validate full name
  const nameValidation = validateFullName(formData.full_name)
  if (!nameValidation.isValid) {
    errors.full_name = nameValidation.error
  }

  // Validate email
  const emailValidation = validateCarSUEmail(formData.email)
  if (!emailValidation.isValid) {
    errors.email = emailValidation.error
  }

  // Validate password
  const passwordValidation = validatePassword(formData.password)
  if (!passwordValidation.isValid) {
    errors.password = passwordValidation.error
  }

  // Validate department
  const departmentValidation = validateDepartment(formData.department)
  if (!departmentValidation.isValid) {
    errors.department = departmentValidation.error
  }

  // Validate role type
  const roleValidation = validateRoleType(formData.role_type)
  if (!roleValidation.isValid) {
    errors.role_type = roleValidation.error
  }

  // Validate contact number (optional)
  const contactValidation = validateContactNumber(formData.contact_number)
  if (!contactValidation.isValid) {
    errors.contact_number = contactValidation.error
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  }
}

