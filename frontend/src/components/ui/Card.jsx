export default function Card({ children, className = '', hover = true, onClick }) {
  return (
    <div
      className={`card ${hover ? 'hover:shadow-medium cursor-pointer' : ''} ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  )
}

