import { forwardRef } from 'react'

const Textarea = forwardRef(({ 
  label, 
  error, 
  icon: Icon,
  className = '',
  ...props 
}, ref) => {
  return (
    <div className="w-full">
      {label && (
        <label className="label">
          {Icon && <Icon size={16} className="inline mr-2" />}
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        className={`input-field min-h-[100px] resize-y ${error ? 'border-red-500 focus:border-red-500' : ''} ${className}`}
        {...props}
      />
      {error && (
        <p className="mt-1 text-sm text-red-600">{error}</p>
      )}
    </div>
  )
})

Textarea.displayName = 'Textarea'

export default Textarea

